import { createHash, randomBytes } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import type { AccessTokenPayload } from '../../common/guards/access-token.guard';

type AuthUser = {
  id: string;
  username: string;
  organizationId: string;
  displayName: string;
  status: string;
  passwordHash: string;
  roles: Array<{
    role: {
      code: string;
      permissions: Array<{ permission: { code: string } }>;
    };
  }>;
  branchAccess: Array<{ branchId: string }>;
};

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    roles: string[];
    branchIds: string[];
  };
}

const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(username: string, password: string): Promise<AuthSession> {
    const organizationId = this.config.getOrThrow<string>('AUTH_ORGANIZATION_ID');
    const normalizedUsername = username.trim().toLowerCase();
    const user = (await this.prisma.user.findFirst({
      where: { organizationId, username: normalizedUsername },
      include: {
        roles: {
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
        branchAccess: { select: { branchId: true } },
      },
    })) as AuthUser | null;

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid username or password');
    }

    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(user.passwordHash, password);
    } catch {
      passwordMatches = false;
    }
    if (!passwordMatches) throw new UnauthorizedException('Invalid username or password');

    return this.createSession(user);
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const tokenHash = this.hashToken(refreshToken);
    const now = new Date();
    const stored = await this.prisma.refreshToken.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: now } },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: {
                  include: { permissions: { include: { permission: true } } },
                },
              },
            },
            branchAccess: { select: { branchId: true } },
          },
        },
      },
    });

    if (!stored || stored.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Refresh session is invalid or expired');
    }

    const user = stored.user as unknown as AuthUser;
    const nextRefreshToken = randomBytes(48).toString('base64url');
    await this.prisma.$transaction(async (transaction) => {
      const revoked = await transaction.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (revoked.count !== 1) {
        throw new UnauthorizedException('Refresh session has already been used');
      }
      await transaction.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: this.hashToken(nextRefreshToken),
          expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        },
      });
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken: nextRefreshToken,
      user: this.toPublicUser(user),
    };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async createSession(user: AuthUser): Promise<AuthSession> {
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  private async signAccessToken(user: AuthUser): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: user.id,
      username: user.username,
      organizationId: user.organizationId,
      roles: [...new Set(user.roles.map(({ role }) => role.code))],
      permissions: [...new Set(user.roles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission.code),
      ))],
      branchIds: user.branchAccess.map(({ branchId }) => branchId),
    };
    return this.jwtService.signAsync(payload);
  }

  private toPublicUser(user: AuthUser): AuthSession['user'] {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      roles: [...new Set(user.roles.map(({ role }) => role.code))],
      branchIds: user.branchAccess.map(({ branchId }) => branchId),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
