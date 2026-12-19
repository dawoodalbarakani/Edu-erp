import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import type { AccessTokenPayload } from './access-token.guard';

type AuthenticatedRequest = Request & { user?: AccessTokenPayload };

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const granted = new Set(request.user?.permissions ?? []);
    if (!required.every((permission) => (granted.has(permission) || granted.has('*')))) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}
