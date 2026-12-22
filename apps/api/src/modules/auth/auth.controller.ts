import { Body, Controller, Delete, Get, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { IsEmail, IsIn, IsOptional, IsString, Length, MinLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { JwtAuthGuard, type VerifiedRequestUser } from '../../common/guards/auth.guards';

class LoginDto {
  @IsString()
  @MinLength(3)
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  fiscalYearId?: string;

  @IsOptional()
  @IsString()
  fiscalYearCode?: string;
}

class BootstrapAdminDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(12)
  password!: string;

  @IsString()
  @MinLength(2)
  displayName!: string;

  @IsOptional()
  organization?: {
    code: string;
    nameEn: string;
    nameAr: string;
    taxNumber?: string;
    email?: string;
    phone?: string;
    website?: string;
    calendarType?: 'gregorian' | 'hijri';
    workWeek?: string[];
  };

  @IsOptional()
  mainBranch?: {
    code: string;
    nameEn: string;
    nameAr: string;
    cityEn: string;
    cityAr: string;
    address?: string;
    phone?: string;
    capacity?: number;
  };

  @IsOptional()
  currencies?: Array<{
    code: string;
    nameEn: string;
    nameAr: string;
    symbol: string;
    subUnit: string;
    rate: number;
    isLocal: boolean;
  }>;

  @IsOptional()
  @IsString()
  defaultCurrency?: string;

  @IsOptional()
  languages?: Array<'ar' | 'en'>;

  @IsOptional()
  @IsIn(['ar', 'en'])
  defaultLanguage?: 'ar' | 'en';

  @IsOptional()
  fiscalYear?: {
    code: string;
    startDate: string;
    endDate: string;
  };

  @IsOptional()
  @IsString()
  timezone?: string;
}

class VerifyMfaLoginDto {
  @IsString()
  @MinLength(20)
  mfaChallengeToken!: string;

  @IsString()
  @Length(6, 6)
  code!: string;
}

class MfaCodeDto {
  @IsString()
  @Length(6, 6)
  code!: string;
}

class MfaDisableDto {
  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @Length(6, 6)
  code!: string;
}

class ChangePasswordDto {
  @IsString()
  @MinLength(8)
  currentPassword!: string;

  @IsString()
  @MinLength(12)
  newPassword!: string;
}

class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  displayName?: string;

  @IsOptional()
  @IsIn(['ar', 'en'])
  preferredLanguage?: 'ar' | 'en';
}

class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

class ResetPasswordDto {
  @IsString()
  @MinLength(32)
  token!: string;

  @IsString()
  @MinLength(12)
  newPassword!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('status')
  async status() {
    return { success: true, data: await this.authService.getStatus() };
  }

  @Get('login-context')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async loginContext() {
    return { success: true, data: await this.authService.getLoginContext() };
  }

  @Post('bootstrap-admin')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async bootstrapAdmin(@Body() dto: BootstrapAdminDto, @Res({ passthrough: true }) res: Response, @Req() req: Request) {
    return { success: true, data: await this.authService.bootstrapAdmin(dto, res, req) };
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response, @Req() req: Request) {
    return {
      success: true,
      data: await this.authService.login(dto.email, dto.password, res, req, {
        organizationId: dto.organizationId,
        branchId: dto.branchId,
        fiscalYearId: dto.fiscalYearId,
        fiscalYearCode: dto.fiscalYearCode,
      }),
    };
  }

  @Post('mfa/verify')
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async verifyMfaLogin(@Body() dto: VerifyMfaLoginDto, @Res({ passthrough: true }) res: Response, @Req() req: Request) {
    return { success: true, data: await this.authService.verifyMfaLogin(dto.mfaChallengeToken, dto.code, res, req) };
  }

  @Post('mfa/setup')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async mfaSetup(@Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.setupMfa(req.user.sub) };
  }

  @Post('mfa/enable')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async mfaEnable(@Body() dto: MfaCodeDto, @Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.enableMfa(req.user.sub, dto.code, req) };
  }

  @Post('mfa/disable')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async mfaDisable(@Body() dto: MfaDisableDto, @Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.disableMfa(req.user.sub, dto.password, dto.code, req) };
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 4, ttl: 60_000 } })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return { success: true, data: await this.authService.requestPasswordReset(dto.email, req) };
  }

  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return { success: true, data: await this.authService.confirmPasswordReset(dto.token, dto.newPassword, req) };
  }

  @Post('refresh')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return { success: true, data: await this.authService.rotateRefreshToken(req, res) };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return { success: true, data: await this.authService.logout(req, res) };
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async logoutAll(@Req() req: Request & { user: VerifiedRequestUser }, @Res({ passthrough: true }) res: Response) {
    return { success: true, data: await this.authService.logoutAll(req.user.sub, req, res) };
  }

  @Get('sessions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async sessions(@Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.listSessions(req.user.sub, req) };
  }

  @Delete('sessions/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async revokeSession(@Param('id') id: string, @Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.revokeSessionById(req.user.sub, id, req) };
  }

  @Post('change-password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async changePassword(@Body() dto: ChangePasswordDto, @Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.changePassword(req.user.sub, dto.currentPassword, dto.newPassword, req) };
  }

  @Patch('profile')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async updateProfile(@Body() dto: UpdateProfileDto, @Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.updateProfile(req.user.sub, dto, req) };
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request & { user: VerifiedRequestUser }) {
    return { success: true, data: await this.authService.getSessionUser(req.user.sub) };
  }
}
