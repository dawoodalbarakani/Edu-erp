import { Module } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { JwtAuthGuard } from '../../common/guards/auth.guards';
import {
  ExpansionController,
  MESSAGING_PORT,
  PORTAL_WORKSPACE_BROKER,
  TRIP_STREAM_BROKER,
  WEBHOOK_DELIVERY_BROKER,
  WHATSAPP_DISPATCH_BROKER,
} from './expansion.controller';
import { OneRosterController } from './oneroster.controller';
import {
  PortalWorkspaceBroker,
  SandboxMessagingAdapter,
  TripStreamBroker,
  WebhookDeliveryBroker,
  WhatsAppDispatchBroker,
} from './provider-ports';

@Module({
  controllers: [ExpansionController, OneRosterController],
  providers: [
    PrismaService,
    JwtAuthGuard,
    { provide: MESSAGING_PORT, useClass: SandboxMessagingAdapter },
    { provide: TRIP_STREAM_BROKER, useClass: TripStreamBroker },
    { provide: WEBHOOK_DELIVERY_BROKER, useClass: WebhookDeliveryBroker },
    { provide: PORTAL_WORKSPACE_BROKER, useClass: PortalWorkspaceBroker },
    { provide: WHATSAPP_DISPATCH_BROKER, useClass: WhatsAppDispatchBroker },
  ],
  exports: [
    MESSAGING_PORT,
    TRIP_STREAM_BROKER,
    WEBHOOK_DELIVERY_BROKER,
    PORTAL_WORKSPACE_BROKER,
    WHATSAPP_DISPATCH_BROKER,
  ],
})
export class ExpansionModule {}
