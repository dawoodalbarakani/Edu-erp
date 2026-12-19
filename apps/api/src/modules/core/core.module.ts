import { Module } from '@nestjs/common';
import { CoreUseCases, PrismaCoreRepository, type CoreRepository, type PrismaCoreClient } from '@manara/core';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { JwtAuthGuard } from '../../common/guards/auth.guards';
import { CORE_REPOSITORY, CORE_USE_CASES, CoreController } from './core.controller';
import { MomkenPlatformController } from './momken-platform.controller';

@Module({
  controllers: [CoreController, MomkenPlatformController],
  providers: [
    PrismaService,
    JwtAuthGuard,
    {
      provide: CORE_REPOSITORY,
      useFactory: (prisma: PrismaService): CoreRepository =>
        new PrismaCoreRepository(prisma as unknown as PrismaCoreClient),
      inject: [PrismaService],
    },
    {
      provide: CORE_USE_CASES,
      useFactory: (repo: CoreRepository): CoreUseCases => new CoreUseCases(repo),
      inject: [CORE_REPOSITORY],
    },
  ],
  exports: [CORE_USE_CASES, CORE_REPOSITORY],
})
export class CoreModule {}
