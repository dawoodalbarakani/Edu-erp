import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { Request } from 'express';

export const PERMISSIONS_KEY = 'manara_permissions';
export const BRANCH_SCOPED_KEY = 'manara_branch_scoped';

export interface VerifiedRequestUser {
  sub: string;
  tenantId: string;
  tenantCode: string;
  email: string;
  displayName: string;
  role: string;
  permissions: string[];
  branchIds: string[];
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: VerifiedRequestUser }>();
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication token required.');
    }
    const token = header.slice('Bearer '.length).trim();
    try {
      const payload = await this.jwtService.verifyAsync<VerifiedRequestUser>(token);
      if (!payload.sub || !payload.tenantId || !payload.tenantCode || !Array.isArray(payload.branchIds) || !Array.isArray(payload.permissions)) {
        throw new UnauthorizedException('Access token is missing required identity or tenant claims.');
      }
      const membership = await this.prisma.tenantMembership.findUnique({
        where: { tenantId_userId: { tenantId: payload.tenantId, userId: payload.sub } },
        include: { tenant: { select: { status: true } }, user: { select: { isActive: true } } },
      });
      if (!membership || membership.status !== 'active' || membership.tenant.status !== 'active' || !membership.user.isActive || !membership.roleCodes.includes(payload.role)) {
        throw new UnauthorizedException('Tenant membership is inactive or unavailable.');
      }
      request.user = { ...payload, branchIds: membership.branchIds };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: VerifiedRequestUser }>();
    const user = request.user;
    if (!user) throw new UnauthorizedException('Authentication required.');
    if (user.role === 'super_admin') return true;

    const hasAll = required.every((perm) => user.permissions.includes(perm));
    if (!hasAll) {
      throw new ForbiddenException('Insufficient permissions for this action.');
    }
    return true;
  }
}

@Injectable()
export class BranchScopeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: VerifiedRequestUser; activeBranchId?: string }>();
    const user = request.user;
    if (!user) throw new UnauthorizedException('Authentication required.');

    const headerBranch = request.headers['x-branch-id'];
    const queryBranch = typeof request.query?.branchId === 'string' ? request.query.branchId : undefined;
    const requestedBranch = (typeof headerBranch === 'string' && headerBranch) || queryBranch;

    if (user.branchIds.length === 0) {
      throw new ForbiddenException('No branch access is assigned to this account.');
    }

    if (!requestedBranch || requestedBranch === 'all') {
      if (user.role !== 'super_admin' && user.branchIds.length === 1) {
        request.activeBranchId = user.branchIds[0];
      }
      // Multi-branch users are scoped by controllers to their assigned branchIds.
      // Never interpret an empty branch list as unrestricted access.
      return true;
    }

    if (!user.branchIds.includes(requestedBranch)) {
      throw new ForbiddenException('Access denied for the requested branch.');
    }
    request.activeBranchId = requestedBranch;
    return true;
  }
}
