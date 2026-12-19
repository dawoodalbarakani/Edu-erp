import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

export interface AccessTokenPayload {
  sub: string;
  username: string;
  organizationId: string;
  roles: string[];
  permissions: string[];
  branchIds: string[];
  mustChangePassword: boolean;
}

type AuthenticatedRequest = Request & { user?: AccessTokenPayload };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieToken = request.cookies?.edu_access as string | undefined;
    const authorization = request.headers.authorization;
    const bearerToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) throw new UnauthorizedException('Authentication required');

    try {
      request.user = await this.jwtService.verifyAsync<AccessTokenPayload>(token);
      if (
        request.user.mustChangePassword &&
        !request.path.endsWith('/auth/change-password')
      ) {
        throw new UnauthorizedException('Password change is required before continuing');
      }
      return true;
    } catch {
      throw new UnauthorizedException('Session is invalid or expired');
    }
  }
}
