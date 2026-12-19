import { Module } from '@nestjs/common';
import { SisUseCases, type SisAuditPort, type SisRepositoryPort } from '@manara/sis';
import { PrismaSisRepository } from '@manara/sis/prisma';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { JwtAuthGuard } from '../../common/guards/auth.guards';
import { SIS_REPOSITORY, SIS_USE_CASES, SisController } from './sis.controller';

@Module({
  controllers: [SisController],
  providers: [
    PrismaService,
    JwtAuthGuard,
    {
      provide: SIS_REPOSITORY,
      useFactory: (prisma: PrismaService): SisRepositoryPort => new PrismaSisRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: SIS_USE_CASES,
      useFactory: (repo: SisRepositoryPort, prisma: PrismaService): SisUseCases => {
        const auditPort: SisAuditPort = {
          recordAudit: async (entry: Parameters<SisAuditPort['recordAudit']>[0]) => {
            await prisma.auditLog.create({
              data: {
                actorUserId: entry.actorUserId,
                branchId: entry.branchId,
                action: entry.action,
                module: 'sis',
                entityType: entry.entityType,
                entityId: entry.entityId,
              },
            });
          },
        };
        return new SisUseCases(repo, auditPort);
      },
      inject: [SIS_REPOSITORY, PrismaService],
    },
  ],
  exports: [SIS_USE_CASES, SIS_REPOSITORY],
})
export class SisModule {}
