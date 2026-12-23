import { Module } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { JwtAuthGuard } from '../../common/guards/auth.guards';
import { ExpansionController, MESSAGING_PORT, TRIP_STREAM_BROKER } from './expansion.controller';
import { OneRosterController } from './oneroster.controller';
import { SandboxMessagingAdapter, TripStreamBroker } from './provider-ports';

@Module({
  controllers: [ExpansionController, OneRosterController],
  providers: [
    PrismaService,
    JwtAuthGuard,
    { provide: MESSAGING_PORT, useClass: SandboxMessagingAdapter },
    { provide: TRIP_STREAM_BROKER, useClass: TripStreamBroker },
  ],
  exports: [MESSAGING_PORT, TRIP_STREAM_BROKER],
})
export class ExpansionModule {}
