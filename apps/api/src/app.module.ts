import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { randomBytes } from 'node:crypto';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { JwtAuthGuard } from './common/guards/auth.guards';
import { PrismaService } from './infrastructure/database/prisma.service';
import { HealthController } from './health/health.controller';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { AdmissionsController } from './modules/admissions.controller';
import { NotificationsController } from './modules/notifications.controller';
import { AiSchoolIntelligenceController } from './modules/ai-school-intelligence.controller';
import { CoreModule } from './modules/core/core.module';
import { SisModule } from './modules/sis/sis.module';
import { ExpansionModule } from './modules/expansion/expansion.module';
import {
  AcademicsController, AccessControlController, BranchesController, FinanceController,
  HrController, OperationsController, OrganizationController, PlatformController, StudentsController,
} from './modules/erp-modules.controller';

const jwtFallbackSecret = randomBytes(32).toString('hex');

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_ACCESS_SECRET || jwtFallbackSecret,
      signOptions: { expiresIn: '15m' },
    }),
    CoreModule,
    SisModule,
    ExpansionModule,
  ],
  controllers: [
    HealthController,
    AuthController,
    NotificationsController,
    AiSchoolIntelligenceController,
    AccessControlController,
    OrganizationController,
    BranchesController,
    AdmissionsController,
    StudentsController,
    AcademicsController,
    FinanceController,
    HrController,
    OperationsController,
    PlatformController,
  ],
  providers: [
    PrismaService,
    JwtAuthGuard,
    AuthService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
