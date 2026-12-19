import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import type { Response, Request } from 'express';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthSessionUser, AuthTokenResponse } from '@manara/contracts';

const REFRESH_COOKIE = 'manara_refresh';
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const ACCESS_TTL_SECONDS = 900; // 15 minutes

function sha256(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  async getStatus() {
    const count = await this.prisma.user.count();
    return { needsBootstrap: count === 0 };
  }

  async bootstrapAdmin(input: { email: string; displayName: string; password: string }, res: Response, req: Request): Promise<AuthTokenResponse> {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const superAdminRole = await this.prisma.role.findUnique({ where: { code: 'super_admin' } });
    if (!superAdminRole) {
      throw new ConflictException('System roles are not seeded yet.');
    }
    const tenant = await this.prisma.tenant.findFirst({ where: { code: 'MANARA-TENANT', status: 'active' } });
    if (!tenant) throw new ConflictException('The default tenant is not provisioned. Run the database seed first.');
    const branches = await this.prisma.branch.findMany({ where: { organization: { tenantId: tenant.id } }, select: { id: true } });
    const branchIds = branches.map((branch) => branch.id);

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(741852963)`;
      const existing = await tx.user.count();
      if (existing > 0) throw new ConflictException('Initial administrator has already been configured.');
      const created = await tx.user.create({
        data: {
          email: input.email.trim().toLowerCase(),
          displayName: input.displayName.trim(),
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
      return created;
    });

    return this.issueSessionTokens(user.id, res, req);
  }

  async login(email: string, password: string, res: Response, req: Request): Promise<AuthTokenResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.issueSessionTokens(user.id, res, req);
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

    const issued = await this.issueSessionTokens(session.userId, res, req, session.id);
    return issued;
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
      permissions,
    };
  }

  private async issueSessionTokens(userId: string, res: Response, req: Request, revokePreviousId?: string): Promise<AuthTokenResponse> {
    const sessionUser = await this.getSessionUser(userId);
    const accessToken = await this.jwtService.signAsync(
      {
        sub: sessionUser.id,
        tenantId: sessionUser.tenantId,
        tenantCode: sessionUser.tenantCode,
        displayName: sessionUser.displayName,
        email: sessionUser.email,
        role: sessionUser.role,
        permissions: sessionUser.permissions,
        branchIds: sessionUser.branchIds,
      },
      { expiresIn: ACCESS_TTL_SECONDS }
    );

    const rawRefresh = randomBytes(48).toString('base64url');
    const newSession = await this.prisma.$transaction(async (tx) => {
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
