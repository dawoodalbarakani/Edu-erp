import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import type { AccessTokenPayload } from '../../common/guards/access-token.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

type AuthenticatedRequest = Request & {
  cookies?: Record<string, string | undefined>;
  user?: AccessTokenPayload;
};

const ACCESS_COOKIE = 'edu_access';
const REFRESH_COOKIE = 'edu_refresh';
const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const session = await this.authService.login(dto.username, dto.password);
    this.setSessionCookies(response, session.accessToken, session.refreshToken);
    return { user: session.user };
  }

  @Public()
  @Post('refresh')
  async refresh(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) throw new UnauthorizedException('Refresh session is missing');

    const session = await this.authService.refresh(refreshToken);
    this.setSessionCookies(response, session.accessToken, session.refreshToken);
    return { user: session.user };
  }

  @Public()
  @Post('logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(request.cookies?.[REFRESH_COOKIE]);
    this.clearSessionCookies(response);
    return { success: true };
  }

  @Post('change-password')
  async changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!request.user?.sub) throw new UnauthorizedException('Authentication required');
    await this.authService.changePassword(
      request.user.sub,
      dto.currentPassword,
      dto.newPassword,
    );
    this.clearSessionCookies(response);
    return { success: true, message: 'Password changed. Please sign in again.' };
  }

  @Get('me')
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }

  private setSessionCookies(response: Response, accessToken: string, refreshToken: string): void {
    const secure = process.env.NODE_ENV === 'production';
    response.cookie(ACCESS_COOKIE, accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/',
      maxAge: ACCESS_MAX_AGE,
    });
    response.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: REFRESH_MAX_AGE,
    });
  }

  private clearSessionCookies(response: Response): void {
    const secure = process.env.NODE_ENV === 'production';
    response.clearCookie(ACCESS_COOKIE, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/',
    });
    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      path: '/api/v1/auth',
    });
  }
}
