import { BadRequestException, Body, Controller, Get, Inject, NotFoundException, Optional, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Prisma } from '@manara/database';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../common/guards/auth.guards';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { MESSAGING_PORT, WHATSAPP_DISPATCH_BROKER } from './expansion/expansion.controller';
import type { MessagingProviderPort, WhatsAppDispatchBroker } from './expansion/provider-ports';

type ScopedRequest = Request & { user: VerifiedRequestUser; activeBranchId?: string; correlationId?: string };

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(MESSAGING_PORT) private readonly messaging?: MessagingProviderPort,
    @Optional() @Inject(WHATSAPP_DISPATCH_BROKER) private readonly whatsappBroker?: WhatsAppDispatchBroker
  ) {}

  @Get()
  @RequirePermissions('communication.read')
  async listMyNotifications(@Req() req: ScopedRequest) {
    const data = await this.prisma.notification.findMany({
      where: { tenantId: req.user.tenantId, userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post()
  @RequirePermissions('communication.write')
  async dispatchNotification(@Body() body: Record<string, unknown>, @Req() req: ScopedRequest) {
    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : '';
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const message = typeof body.body === 'string' ? body.body.trim() : '';
    const channel = typeof body.channel === 'string' ? body.channel : 'in_app';
    if (!userId || !titleEn || !titleAr || !message) {
      throw new BadRequestException('userId, titleEn, titleAr, and body are required.');
    }
    if (titleEn.length > 160 || titleAr.length > 160 || message.length > 5000) {
      throw new BadRequestException('Notification content exceeds the supported length.');
    }
    if (channel !== 'in_app' && channel !== 'whatsapp' && channel !== 'sms') {
      throw new BadRequestException('Channel must be in_app, whatsapp, or sms.');
    }

    if ((channel === 'whatsapp' || channel === 'sms') && this.messaging) {
      const templateCode = typeof body.templateCode === 'string' && body.templateCode.trim()
        ? body.templateCode.trim()
        : 'announcement_reminder';
      const dispatch = await this.messaging.sendTemplateMessage({
        tenantId: req.user.tenantId,
        branchId: req.activeBranchId,
        channel,
        templateCode,
        recipientRef: userId,
        bodyPreview: message,
        triggerEvent: 'notification.dispatch',
      });
      this.whatsappBroker?.record(req.user.tenantId, {
        channel: channel === 'whatsapp' ? 'whatsapp_sandbox' : 'sms_sandbox',
        templateCode,
        recipientLabel: userId,
        bodyPreview: message,
        status: dispatch.deliveryStatus,
        providerMode: dispatch.providerMode,
        externalMessageId: dispatch.externalMessageId,
        lastError: dispatch.errorMessage,
        triggerEvent: 'notification.dispatch',
      });
      const log = await this.prisma.messageDispatchLog.create({
        data: {
          tenantId: req.user.tenantId,
          branchId: req.activeBranchId,
          channel,
          templateCode,
          recipientRef: userId,
          providerMode: dispatch.providerMode,
          deliveryStatus: dispatch.deliveryStatus,
          payloadSummary: message,
        },
      }).catch(() => null);
      return {
        success: true,
        data: {
          id: log?.id ?? dispatch.externalMessageId,
          channel,
          status: dispatch.deliveryStatus,
          providerMode: dispatch.providerMode,
          externalMessageId: dispatch.externalMessageId,
        },
        correlationId: req.correlationId,
      };
    }

    const visibleBranchIds = req.activeBranchId ? [req.activeBranchId] : req.user.branchIds;
    const event = await this.prisma.$transaction(async (tx) => {
      const recipient = await tx.tenantMembership.findFirst({
        where: {
          tenantId: req.user.tenantId,
          userId,
          branchIds: { hasSome: visibleBranchIds },
          status: 'active',
          tenant: { status: 'active' },
          user: { isActive: true },
        },
        select: { id: true },
      });
      if (!recipient) throw new NotFoundException('Recipient is not an active member of this tenant.');
      return tx.outboxEvent.create({
        data: {
          tenantId: req.user.tenantId,
          aggregateType: 'notification',
          aggregateId: userId,
          eventType: 'notification.dispatch',
          payloadJson: { userId, titleEn, titleAr, body: message, channel } as Prisma.InputJsonValue,
        },
        select: { id: true, status: true, createdAt: true },
      });
    });
    return { success: true, data: { ...event, status: 'queued' }, correlationId: req.correlationId };
  }

  @Patch(':id/read')
  @RequirePermissions('communication.read')
  async markNotificationRead(@Param('id') id: string, @Req() req: ScopedRequest) {
    const updated = await this.prisma.notification.updateMany({
      where: { id, tenantId: req.user.tenantId, userId: req.user.sub },
      data: { readAt: new Date(), status: 'read' },
    });
    if (!updated.count) throw new NotFoundException('Notification not found.');
    const data = await this.prisma.notification.findFirst({
      where: { id, tenantId: req.user.tenantId, userId: req.user.sub },
    });
    return { success: true, data, correlationId: req.correlationId };
  }
}
