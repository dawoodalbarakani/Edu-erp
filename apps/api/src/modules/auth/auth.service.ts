import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import type { Response, Request } from 'express';
import {
  evaluatePasswordStrength,
  generateMonthlyFinancialPeriods,
  validateFiscalYearRange,
  validateSetupCode,
  validateUsernameOrEmail,
} from '@manara/domain';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type {
  AuthLoginResponse,
  AuthSessionRecord,
  AuthSessionUser,
  AuthTokenResponse,
  BootstrapSetupPayload,
  LoginContextResponse,
  MfaSetupResponse,
} from '@manara/contracts';
import {
  LoginAttemptTracker,
  PasswordResetTokenStore,
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateBase32Secret,
  verifyTotpCode,
} from './auth-crypto';

const REFRESH_COOKIE = 'manara_refresh';
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const ACCESS_TTL_SECONDS = 900; // 15 minutes
const MFA_CHALLENGE_TTL_SECONDS = 300; // 5 minutes

function sha256(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly loginAttempts = new LoginAttemptTracker(5, 15 * 60 * 1000);
  private readonly resetTokens = new PasswordResetTokenStore(30 * 60 * 1000);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  private attemptKey(email: string, req: Request): string {
    return `${email.trim().toLowerCase()}|${req.ip || 'unknown'}`;
  }

  private async logAuthEvent(
    action: string,
    actorUserId: string | null,
    entityId: string | null,
    req: Request
  ) {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId,
          action,
          module: 'auth',
          entityType: 'User',
          entityId,
          ipAddress: req.ip,
        },
      });
    } catch {
      // Do not fail auth flows on transient audit write errors.
    }
  }

  async getStatus() {
    const count = await this.prisma.user.count();
    return { needsBootstrap: count === 0 };
  }

  async getLoginContext(): Promise<LoginContextResponse> {
    const count = await this.prisma.user.count();
    const tenant = await this.prisma.tenant.findFirst({ where: { code: 'MANARA-TENANT', status: 'active' } });
    if (!tenant) {
      return {
        needsBootstrap: count === 0,
        organizations: [],
        branches: [],
        fiscalYears: [],
        defaultCurrency: 'SAR',
        defaultLanguage: 'ar',
        enabledLanguages: ['ar', 'en'],
      };
    }

    const organizations = await this.prisma.organization.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        code: true,
        nameEn: true,
        nameAr: true,
        defaultLanguage: true,
        defaultCurrency: true,
      },
    });
    const orgIds = organizations.map((o) => o.id);

    const [branches, fiscalYears] = await Promise.all([
      orgIds.length > 0
        ? this.prisma.branch.findMany({
            where: { organizationId: { in: orgIds }, status: 'active' },
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              organizationId: true,
              code: true,
              nameEn: true,
              nameAr: true,
              cityEn: true,
              cityAr: true,
            },
          })
        : Promise.resolve([]),
      orgIds.length > 0
        ? this.prisma.fiscalYear.findMany({
            where: { organizationId: { in: orgIds } },
            orderBy: { startDate: 'desc' },
            select: {
              id: true,
              organizationId: true,
              code: true,
              startDate: true,
              endDate: true,
              isClosed: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const firstOrg = organizations[0];
    return {
      needsBootstrap: count === 0,
      organizations: organizations.map((o) => ({
        ...o,
        defaultLanguage: o.defaultLanguage === 'en' ? 'en' : 'ar',
      })),
      branches,
      fiscalYears: fiscalYears.map((fy) => ({
        ...fy,
        startDate: fy.startDate.toISOString(),
        endDate: fy.endDate.toISOString(),
      })),
      defaultCurrency: firstOrg?.defaultCurrency || 'SAR',
      defaultLanguage: firstOrg?.defaultLanguage === 'en' ? 'en' : 'ar',
      enabledLanguages: ['ar', 'en'],
    };
  }

  async bootstrapAdmin(
    input: BootstrapSetupPayload,
    res: Response,
    req: Request
  ): Promise<AuthTokenResponse> {
    const strength = evaluatePasswordStrength(input.password);
    if (!strength.meetsEnterprisePolicy) {
      throw new BadRequestException(
        'Password must be at least 12 characters with uppercase, lowercase, and numeric characters.'
      );
    }

    if (input.organization && !validateSetupCode(input.organization.code)) {
      throw new BadRequestException('Organization code must be 2-32 alphanumeric characters, hyphens, or underscores.');
    }
    if (input.mainBranch && !validateSetupCode(input.mainBranch.code)) {
      throw new BadRequestException('Main branch code must be 2-32 alphanumeric characters, hyphens, or underscores.');
    }
    if (input.fiscalYear && !validateFiscalYearRange(input.fiscalYear.startDate, input.fiscalYear.endDate)) {
      throw new BadRequestException('Fiscal year start date must precede end date.');
    }

    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const superAdminRole = await this.prisma.role.findUnique({ where: { code: 'super_admin' } });
    if (!superAdminRole) {
      throw new ConflictException('System roles are not seeded yet.');
    }
    const tenant = await this.prisma.tenant.findFirst({ where: { code: 'MANARA-TENANT', status: 'active' } });
    if (!tenant) throw new ConflictException('The default tenant is not provisioned. Run the database seed first.');

    const defaultLanguage: 'ar' | 'en' = input.defaultLanguage === 'en' ? 'en' : 'ar';
    const defaultCurrency = (input.defaultCurrency || 'SAR').trim().toUpperCase();

    const setupResult = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(741852963)`;
      const existing = await tx.user.count();
      if (existing > 0) throw new ConflictException('Initial administrator has already been configured.');

      let primaryOrg = await tx.organization.findFirst({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: 'asc' },
      });

      if (input.organization) {
        const orgData = {
          code: input.organization.code.trim().toUpperCase(),
          nameEn: input.organization.nameEn.trim(),
          nameAr: input.organization.nameAr.trim(),
          taxNumber: (input.organization.taxNumber || '').trim(),
          email: (input.organization.email || input.email).trim(),
          phone: (input.organization.phone || '').trim(),
          website: (input.organization.website || '').trim(),
          defaultLanguage,
          defaultCurrency,
          defaultWorkWeek:
            Array.isArray(input.organization.workWeek) && input.organization.workWeek.length > 0
              ? input.organization.workWeek
              : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
        };
        primaryOrg = await tx.organization.upsert({
          where: { code: orgData.code },
          update: orgData,
          create: { tenantId: tenant.id, ...orgData },
        });
        await tx.organizationSettings.upsert({
          where: { organizationId: primaryOrg.id },
          update: {
            calendarType: input.organization.calendarType === 'hijri' ? 'hijri' : 'gregorian',
          },
          create: {
            organizationId: primaryOrg.id,
            calendarType: input.organization.calendarType === 'hijri' ? 'hijri' : 'gregorian',
          },
        });
      }

      if (primaryOrg && input.mainBranch) {
        const brData = {
          code: input.mainBranch.code.trim().toUpperCase(),
          nameEn: input.mainBranch.nameEn.trim(),
          nameAr: input.mainBranch.nameAr.trim(),
          cityEn: input.mainBranch.cityEn.trim(),
          cityAr: input.mainBranch.cityAr.trim(),
          address: (input.mainBranch.address || '').trim(),
          phone: (input.mainBranch.phone || '').trim(),
          capacity:
            typeof input.mainBranch.capacity === 'number' && Number.isFinite(input.mainBranch.capacity) && input.mainBranch.capacity > 0
              ? Math.floor(input.mainBranch.capacity)
              : 600,
          currency: defaultCurrency,
          defaultLanguage,
          workWeek:
            Array.isArray(input.organization?.workWeek) && input.organization.workWeek.length > 0
              ? input.organization.workWeek
              : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
        };
        const branch = await tx.branch.upsert({
          where: { code: brData.code },
          update: brData,
          create: { organizationId: primaryOrg.id, ...brData },
        });
        await tx.branchSettings.upsert({
          where: { branchId: branch.id },
          update: {},
          create: { branchId: branch.id },
        });
      }

      let primaryFiscalYear: { id: string; code: string } | null = null;
      if (primaryOrg && input.fiscalYear) {
        const fyCode = input.fiscalYear.code.trim().toUpperCase();
        const start = new Date(input.fiscalYear.startDate);
        const end = new Date(input.fiscalYear.endDate);
        const fy = await tx.fiscalYear.upsert({
          where: { code: fyCode },
          update: { startDate: start, endDate: end, organizationId: primaryOrg.id },
          create: {
            organizationId: primaryOrg.id,
            code: fyCode,
            startDate: start,
            endDate: end,
            isClosed: false,
          },
        });
        primaryFiscalYear = { id: fy.id, code: fy.code };

        const periods = generateMonthlyFinancialPeriods(input.fiscalYear.startDate, input.fiscalYear.endDate);
        for (const p of periods) {
          await tx.financialPeriod.upsert({
            where: { fiscalYearId_code: { fiscalYearId: fy.id, code: p.code } },
            update: { startDate: new Date(p.startDate), endDate: new Date(p.endDate) },
            create: {
              fiscalYearId: fy.id,
              code: p.code,
              startDate: new Date(p.startDate),
              endDate: new Date(p.endDate),
              isClosed: false,
            },
          });
        }
      }

      if (Array.isArray(input.currencies) && input.currencies.length > 0) {
        for (const c of input.currencies) {
          const code = (c.code || '').trim().toUpperCase();
          if (!code || !Number.isFinite(c.rate) || c.rate <= 0) continue;
          const isLocal = Boolean(c.isLocal || code === defaultCurrency);
          await tx.currencyRate.upsert({
            where: { tenantId_code: { tenantId: tenant.id, code } },
            update: {
              nameEn: c.nameEn.trim(),
              nameAr: c.nameAr.trim(),
              symbol: c.symbol.trim(),
              subUnit: c.subUnit.trim(),
              isLocal,
              rate: isLocal ? 1 : c.rate,
              minRate: isLocal ? 1 : Math.max(0.0001, c.rate * 0.85),
              maxRate: isLocal ? 1 : c.rate * 1.15,
              active: true,
            },
            create: {
              tenantId: tenant.id,
              code,
              nameEn: c.nameEn.trim(),
              nameAr: c.nameAr.trim(),
              symbol: c.symbol.trim(),
              subUnit: c.subUnit.trim(),
              isLocal,
              rate: isLocal ? 1 : c.rate,
              minRate: isLocal ? 1 : Math.max(0.0001, c.rate * 0.85),
              maxRate: isLocal ? 1 : c.rate * 1.15,
              active: true,
            },
          });
        }
      }

      const branches = await tx.branch.findMany({
        where: { organization: { tenantId: tenant.id } },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      const branchIds = branches.map((branch) => branch.id);

      const created = await tx.user.create({
        data: {
          email: input.email.trim().toLowerCase(),
          displayName: input.displayName.trim(),
          preferredLanguage: defaultLanguage,
          passwordHash,
          roles: { create: { roleId: superAdminRole.id } },
          branches: {
            create: branches.map((b, idx) => ({ branchId: b.id, isDefault: idx === 0 })),
          },
          tenantMemberships: {
            create: {
              tenantId: tenant.id,
              roleCodes: ['super_admin'],
              branchIds,
              defaultBranchId: branchIds[0] ?? null,
              isDefaultTenant: true,
              status: 'active',
            },
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: created.id,
          action: 'BOOTSTRAP_ADMIN',
          module: 'auth',
          entityType: 'User',
          entityId: created.id,
          ipAddress: req.ip,
        },
      });
      return {
        user: created,
        organizationId: primaryOrg?.id,
        organizationCode: primaryOrg?.code,
        branchId: branchIds[0],
        fiscalYearId: primaryFiscalYear?.id,
        fiscalYearCode: primaryFiscalYear?.code,
      };
    });

    return this.issueSessionTokens(setupResult.user.id, res, req, undefined, {
      organizationId: setupResult.organizationId,
      organizationCode: setupResult.organizationCode,
      branchId: setupResult.branchId,
      fiscalYearId: setupResult.fiscalYearId,
      fiscalYearCode: setupResult.fiscalYearCode,
    });
  }

  async login(
    identifier: string,
    password: string,
    res: Response,
    req: Request,
    context?: { organizationId?: string; branchId?: string; fiscalYearId?: string; fiscalYearCode?: string }
  ): Promise<AuthLoginResponse> {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    if (!validateUsernameOrEmail(normalizedIdentifier)) {
      throw new BadRequestException('Please enter a valid username or email address.');
    }
    const lockKey = this.attemptKey(normalizedIdentifier, req);
    const lockState = this.loginAttempts.check(lockKey);
    if (lockState.locked) {
      await this.logAuthEvent('LOGIN_LOCKED', null, normalizedIdentifier, req);
      throw new UnauthorizedException(
        `Too many failed sign-in attempts. Please wait ${Math.ceil(lockState.remainingSeconds / 60)} minute(s) and try again.`
      );
    }

    const user = normalizedIdentifier.includes('@')
      ? await this.prisma.user.findUnique({ where: { email: normalizedIdentifier } })
      : await this.prisma.user.findFirst({
          where: { email: { startsWith: `${normalizedIdentifier}@` } },
        });
    if (!user || !user.isActive) {
      this.loginAttempts.recordFailure(lockKey);
      await this.logAuthEvent('LOGIN_FAILED', null, normalizedIdentifier, req);
      throw new UnauthorizedException('Invalid email or password.');
    }
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      const updated = this.loginAttempts.recordFailure(lockKey);
      await this.logAuthEvent(updated.locked ? 'LOGIN_LOCKED' : 'LOGIN_FAILED', user.id, user.id, req);
      throw new UnauthorizedException('Invalid email or password.');
    }

    this.loginAttempts.clear(lockKey);

    const resolvedContext = await this.validateLoginContext(user.id, context);

    if (user.mfaEnabled && user.mfaSecretEncrypted) {
      const mfaChallengeToken = await this.jwtService.signAsync(
        { sub: user.id, purpose: 'mfa_challenge', ctx: resolvedContext },
        { expiresIn: MFA_CHALLENGE_TTL_SECONDS }
      );
      return {
        mfaRequired: true,
        mfaChallengeToken,
        expiresInSeconds: MFA_CHALLENGE_TTL_SECONDS,
      };
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.logAuthEvent('LOGIN_SUCCESS', user.id, user.id, req);
    return this.issueSessionTokens(user.id, res, req, undefined, resolvedContext);
  }

  private async validateLoginContext(
    userId: string,
    context?: { organizationId?: string; branchId?: string; fiscalYearId?: string; fiscalYearCode?: string }
  ): Promise<{
    organizationId?: string;
    organizationCode?: string;
    branchId?: string;
    fiscalYearId?: string;
    fiscalYearCode?: string;
  }> {
    if (!context) return {};
    const sessionUser = await this.getSessionUser(userId);
    const result: {
      organizationId?: string;
      organizationCode?: string;
      branchId?: string;
      fiscalYearId?: string;
      fiscalYearCode?: string;
    } = {};

    if (context.organizationId) {
      const org = await this.prisma.organization.findFirst({
        where: { id: context.organizationId, tenantId: sessionUser.tenantId },
        select: { id: true, code: true },
      });
      if (!org) throw new UnauthorizedException('Selected organization is not accessible.');
      result.organizationId = org.id;
      result.organizationCode = org.code;
    }

    if (context.branchId) {
      if (!sessionUser.branchIds.includes(context.branchId)) {
        throw new UnauthorizedException('Selected branch is not assigned to your account.');
      }
      result.branchId = context.branchId;
    }

    if (context.fiscalYearId || context.fiscalYearCode) {
      const fy = await this.prisma.fiscalYear.findFirst({
        where: {
          ...(context.fiscalYearId ? { id: context.fiscalYearId } : { code: context.fiscalYearCode }),
          organization: {
            tenantId: sessionUser.tenantId,
            ...(result.organizationId ? { id: result.organizationId } : {}),
          },
        },
        select: { id: true, code: true },
      });
      if (!fy) throw new BadRequestException('Selected financial year is invalid for this organization.');
      result.fiscalYearId = fy.id;
      result.fiscalYearCode = fy.code;
    }

    return result;
  }

  async verifyMfaLogin(
    mfaChallengeToken: string,
    code: string,
    res: Response,
    req: Request
  ): Promise<AuthTokenResponse> {
    let payload: {
      sub?: string;
      purpose?: string;
      ctx?: {
        organizationId?: string;
        organizationCode?: string;
        branchId?: string;
        fiscalYearId?: string;
        fiscalYearCode?: string;
      };
    };
    try {
      payload = await this.jwtService.verifyAsync(mfaChallengeToken);
    } catch {
      throw new UnauthorizedException('MFA verification session expired. Please sign in again.');
    }
    if (!payload.sub || payload.purpose !== 'mfa_challenge') {
      throw new UnauthorizedException('Invalid MFA challenge token.');
    }

    const mfaKey = `mfa|${payload.sub}`;
    if (this.loginAttempts.check(mfaKey).locked) {
      throw new UnauthorizedException('Too many invalid verification codes. Please wait before trying again.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || !user.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new UnauthorizedException('Account verification is unavailable.');
    }

    const secret = decryptSecret(user.mfaSecretEncrypted);
    if (!verifyTotpCode(secret, code)) {
      this.loginAttempts.recordFailure(mfaKey);
      await this.logAuthEvent('MFA_LOGIN_FAILED', user.id, user.id, req);
      throw new UnauthorizedException('Invalid 6-digit verification code.');
    }

    this.loginAttempts.clear(mfaKey);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.logAuthEvent('LOGIN_SUCCESS_MFA', user.id, user.id, req);
    return this.issueSessionTokens(user.id, res, req, undefined, payload.ctx);
  }

  async setupMfa(userId: string): Promise<MfaSetupResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable.');
    const secret = generateBase32Secret();
    const encrypted = encryptSecret(secret);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecretEncrypted: encrypted },
    });
    return {
      secret,
      otpAuthUri: buildOtpAuthUri({ secret, accountEmail: user.email }),
    };
  }

  async enableMfa(userId: string, code: string, req: Request) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive || !user.mfaSecretEncrypted) {
      throw new BadRequestException('Start two-factor setup before verifying a code.');
    }
    const secret = decryptSecret(user.mfaSecretEncrypted);
    if (!verifyTotpCode(secret, code)) {
      throw new UnauthorizedException('Invalid 6-digit verification code.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    });
    await this.logAuthEvent('MFA_ENABLED', user.id, user.id, req);
    return { mfaEnabled: true as const };
  }

  async disableMfa(userId: string, password: string, code: string, req: Request) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable.');
    const validPassword = await argon2.verify(user.passwordHash, password);
    if (!validPassword) throw new UnauthorizedException('Current password is incorrect.');
    if (user.mfaEnabled && user.mfaSecretEncrypted) {
      const secret = decryptSecret(user.mfaSecretEncrypted);
      if (!verifyTotpCode(secret, code)) {
        throw new UnauthorizedException('Invalid 6-digit verification code.');
      }
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: false, mfaSecretEncrypted: null },
    });
    await this.logAuthEvent('MFA_DISABLED', user.id, user.id, req);
    return { mfaEnabled: false as const };
  }

  async listSessions(userId: string, req: Request): Promise<AuthSessionRecord[]> {
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    const currentHash = typeof rawToken === 'string' && rawToken.length >= 32 ? sha256(rawToken) : null;
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        refreshTokenHash: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent ?? null,
      ipAddress: s.ipAddress ?? null,
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: Boolean(currentHash && s.refreshTokenHash === currentHash),
    }));
  }

  async revokeSessionById(userId: string, sessionId: string, req: Request) {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Active session not found.');
    }
    await this.logAuthEvent('SESSION_REVOKED', userId, sessionId, req);
    return { revoked: true as const, id: sessionId };
  }

  async logoutAll(userId: string, req: Request, res: Response) {
    this.verifyCsrfOrigin(req);
    const updated = await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
    await this.logAuthEvent('LOGOUT_ALL', userId, userId, req);
    return { revokedCount: updated.count };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string, req: Request) {
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.meetsEnterprisePolicy) {
      throw new BadRequestException(
        'New password must be at least 12 characters with uppercase, lowercase, and numeric characters.'
      );
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable.');
    const valid = await argon2.verify(user.passwordHash, currentPassword);
    if (!valid) throw new UnauthorizedException('Current password is incorrect.');

    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    const currentHash = typeof rawToken === 'string' && rawToken.length >= 32 ? sha256(rawToken) : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.session.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(currentHash ? { refreshTokenHash: { not: currentHash } } : {}),
        },
        data: { revokedAt: new Date() },
      });
    });

    await this.logAuthEvent('PASSWORD_CHANGED', userId, userId, req);
    return { changed: true as const };
  }

  async updateProfile(
    userId: string,
    patch: { displayName?: string; preferredLanguage?: 'ar' | 'en' },
    req: Request
  ): Promise<AuthSessionUser> {
    const data: { displayName?: string; preferredLanguage?: string } = {};
    if (typeof patch.displayName === 'string' && patch.displayName.trim().length >= 2) {
      data.displayName = patch.displayName.trim().slice(0, 120);
    }
    if (patch.preferredLanguage === 'ar' || patch.preferredLanguage === 'en') {
      data.preferredLanguage = patch.preferredLanguage;
    }
    if (Object.keys(data).length > 0) {
      await this.prisma.user.update({ where: { id: userId }, data });
      await this.logAuthEvent('PROFILE_UPDATED', userId, userId, req);
    }
    return this.getSessionUser(userId);
  }

  async requestPasswordReset(email: string, req: Request) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (user && user.isActive) {
      this.resetTokens.issue(user.id, user.email);
      await this.logAuthEvent('PASSWORD_RESET_REQUESTED', user.id, user.id, req);
      // Production email delivery integrates with the messaging worker.
      // Never return the raw reset token in the API response.
    }
    return { accepted: true as const };
  }

  async confirmPasswordReset(token: string, newPassword: string, req: Request) {
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.meetsEnterprisePolicy) {
      throw new BadRequestException(
        'Password must be at least 12 characters with uppercase, lowercase, and numeric characters.'
      );
    }
    const record = this.resetTokens.consume(token);
    if (!record) {
      throw new UnauthorizedException('Password reset link is invalid or has expired.');
    }
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    await this.logAuthEvent('PASSWORD_RESET_COMPLETED', record.userId, record.userId, req);
    return { reset: true as const };
  }

  async rotateRefreshToken(req: Request, res: Response): Promise<AuthTokenResponse> {
    this.verifyCsrfOrigin(req);
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    if (typeof rawToken !== 'string' || rawToken.length < 32) {
      throw new UnauthorizedException('Missing refresh token cookie.');
    }
    const tokenHash = sha256(rawToken);
    const session = await this.prisma.session.findUnique({ where: { refreshTokenHash: tokenHash } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh session is expired or revoked.');
    }

    return this.issueSessionTokens(session.userId, res, req, session.id);
  }

  async logout(req: Request, res: Response) {
    this.verifyCsrfOrigin(req);
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    if (typeof rawToken === 'string' && rawToken.length >= 32) {
      await this.prisma.session.updateMany({
        where: { refreshTokenHash: sha256(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
    await this.logAuthEvent('LOGOUT', null, null, req);
    return { loggedOut: true as const };
  }

  async getSessionUser(userId: string): Promise<AuthSessionUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
        branches: true,
        tenantMemberships: { where: { status: 'active' }, include: { tenant: true } },
      },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable.');
    const membership = user.tenantMemberships.find((item) => item.isDefaultTenant) ?? user.tenantMemberships[0];
    if (!membership || membership.tenant.status !== 'active') {
      throw new UnauthorizedException('No active tenant membership is assigned to this account.');
    }
    const tenantRoles = user.roles.filter((userRole) => membership.roleCodes.includes(userRole.role.code));
    const permissions = Array.from(
      new Set(tenantRoles.flatMap((userRole) => userRole.role.permissions.map((rp) => rp.permission.code)))
    );
    const preferredBranch = user.branches.find((b) => b.isDefault)?.branchId ?? user.branches[0]?.branchId ?? null;
    const defaultBranch = preferredBranch && membership.branchIds.includes(preferredBranch)
      ? preferredBranch
      : membership.branchIds[0] ?? null;
    return {
      id: user.id,
      tenantId: membership.tenantId,
      tenantCode: membership.tenant.code,
      email: user.email,
      displayName: user.displayName,
      role: tenantRoles[0]?.role.code ?? 'parent',
      branchIds: membership.branchIds,
      defaultBranchId: membership.defaultBranchId ?? defaultBranch,
      preferredLanguage: user.preferredLanguage === 'en' ? 'en' : 'ar',
      mfaEnabled: Boolean(user.mfaEnabled),
      permissions,
    };
  }

  private async issueSessionTokens(
    userId: string,
    res: Response,
    req: Request,
    revokePreviousId?: string,
    activeContext?: {
      organizationId?: string;
      organizationCode?: string;
      branchId?: string;
      fiscalYearId?: string;
      fiscalYearCode?: string;
    }
  ): Promise<AuthTokenResponse> {
    const baseUser = await this.getSessionUser(userId);
    const sessionUser: AuthSessionUser = {
      ...baseUser,
      ...(activeContext?.organizationId ? { organizationId: activeContext.organizationId } : {}),
      ...(activeContext?.organizationCode ? { organizationCode: activeContext.organizationCode } : {}),
      ...(activeContext?.branchId ? { defaultBranchId: activeContext.branchId } : {}),
      ...(activeContext?.fiscalYearId ? { fiscalYearId: activeContext.fiscalYearId } : {}),
      ...(activeContext?.fiscalYearCode ? { fiscalYearCode: activeContext.fiscalYearCode } : {}),
    };
    const accessToken = await this.jwtService.signAsync(
      {
        sub: sessionUser.id,
        tenantId: sessionUser.tenantId,
        tenantCode: sessionUser.tenantCode,
        organizationId: sessionUser.organizationId,
        fiscalYearId: sessionUser.fiscalYearId,
        displayName: sessionUser.displayName,
        email: sessionUser.email,
        role: sessionUser.role,
        permissions: sessionUser.permissions,
        branchIds: sessionUser.branchIds,
      },
      { expiresIn: ACCESS_TTL_SECONDS }
    );

    const rawRefresh = randomBytes(48).toString('base64url');
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: {
          userId,
          refreshTokenHash: sha256(rawRefresh),
          expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
          userAgent: req.headers['user-agent']?.slice(0, 240),
          ipAddress: req.ip,
        },
      });
      if (revokePreviousId) {
        const revoked = await tx.session.updateMany({
          where: { id: revokePreviousId, revokedAt: null, expiresAt: { gt: new Date() } },
          data: { revokedAt: new Date(), replacedById: created.id },
        });
        if (revoked.count !== 1) throw new UnauthorizedException('Refresh session has already been rotated or revoked.');
      }
      return created;
    });

    res.cookie(REFRESH_COOKIE, rawRefresh, { ...this.cookieOptions(), maxAge: REFRESH_TTL_MS });
    return { accessToken, expiresInSeconds: ACCESS_TTL_SECONDS, user: sessionUser };
  }

  private cookieOptions() {
    const isProd = process.env.NODE_ENV === 'production';
    return {
      httpOnly: true,
      secure: isProd,
      sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
      partitioned: isProd,
      path: '/api/v1/auth',
    };
  }

  private verifyCsrfOrigin(req: Request) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    const hasCustomHeader = Boolean(req.headers['x-requested-with']);
    const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => {
        try { return new URL(value).origin; } catch { return ''; }
      });
    if (origin) {
      try {
        const parsed = new URL(origin);
        const isSameHost = Boolean(host && parsed.host === host);
        const isConfiguredOrigin = allowedOrigins.includes(parsed.origin);
        if (!isSameHost && !isConfiguredOrigin) {
          throw new UnauthorizedException('Invalid request origin.');
        }
      } catch {
        throw new UnauthorizedException('Invalid request origin.');
      }
    } else if (!hasCustomHeader || req.headers['sec-fetch-site'] === 'cross-site') {
      throw new UnauthorizedException('Missing or invalid CSRF verification context.');
    }
  }
}

