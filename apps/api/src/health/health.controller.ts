import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { HealthStatus } from '@manara/contracts';
import { PrismaService } from '../infrastructure/database/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    let database: 'up' | 'down' | 'unconfigured' = 'unconfigured';
    if (process.env.DATABASE_URL) {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        database = 'up';
      } catch {
        database = 'down';
      }
    }
    return {
      status: database === 'down' ? 'degraded' : 'ok',
      service: 'manara-erp-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      checks: {
        database,
        redis: process.env.REDIS_URL ? 'up' : 'unconfigured',
      },
    };
  }

  @Get('live')
  live() {
    return { status: 'alive', service: 'momken-erp-api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  async ready() {
    const status = await this.check();
    return {
      ready: status.checks.database !== 'down',
      ...status,
    };
  }
}
