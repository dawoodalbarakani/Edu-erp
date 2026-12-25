import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { HealthStatus } from '@manara/contracts';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { evaluateSystemHealth, isSystemReady } from './health-check';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    return evaluateSystemHealth({
      databaseUrl: process.env.DATABASE_URL,
      redisUrl: process.env.REDIS_URL,
      databaseTimeoutMs: 2000,
      checkDatabase: async () => {
        await this.prisma.$queryRaw`SELECT 1`;
        return true;
      },
    });
  }

  @Get('live')
  live() {
    return { status: 'alive', service: 'manara-erp-api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  async ready() {
    const status = await this.check();
    if (!isSystemReady(status)) {
      throw new ServiceUnavailableException({
        ready: false,
        ...status,
      });
    }
    return {
      ready: true,
      ...status,
    };
  }
}
