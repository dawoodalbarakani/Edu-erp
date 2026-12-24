import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';

export interface OutboundMessageInput {
  tenantId: string;
  branchId?: string;
  channel: 'whatsapp' | 'sms' | 'portal';
  templateCode: string;
  recipientRef: string;
  bodyPreview: string;
  triggerEvent?: string;
  simulateFailure?: boolean;
}

export interface OutboundMessageResult {
  providerMode: 'sandbox' | 'live';
  deliveryStatus: 'delivered_sandbox' | 'queued' | 'read' | 'failed';
  externalMessageId: string;
  errorMessage?: string | null;
}

export interface MessagingProviderStatus {
  providerMode: 'sandbox' | 'live';
  metaCloudConfigured: boolean;
  hasPhoneNumberId: boolean;
  hasApiToken: boolean;
  automatedTriggers: string[];
}

export interface MessagingProviderPort {
  sendTemplateMessage(input: OutboundMessageInput): Promise<OutboundMessageResult>;
  getProviderStatus(): MessagingProviderStatus;
}

/**
 * Default sandbox messaging adapter — persists outbound templates deterministically
 * without calling external vendors or leaking credentials.
 * When WHATSAPP_PROVIDER_MODE === 'live' with WHATSAPP_API_TOKEN and
 * WHATSAPP_PHONE_NUMBER_ID configured, attempts Meta WhatsApp Cloud API delivery
 * and reports failures cleanly without throwing.
 */
export class SandboxMessagingAdapter implements MessagingProviderPort {
  getProviderStatus(): MessagingProviderStatus {
    const hasApiToken = Boolean(process.env.WHATSAPP_API_TOKEN);
    const hasPhoneNumberId = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID);
    const metaCloudConfigured = hasApiToken && hasPhoneNumberId;
    const providerMode = process.env.WHATSAPP_PROVIDER_MODE === 'live' && metaCloudConfigured ? 'live' : 'sandbox';
    return {
      providerMode,
      metaCloudConfigured,
      hasPhoneNumberId,
      hasApiToken,
      automatedTriggers: [
        'admission.status_changed',
        'student.enrolled',
        'transport.boarding',
        'transport.dropoff',
        'transport.status_changed',
        'cover.assigned',
        'portal.excuse_submitted',
        'portal.excuse_reviewed',
        'finance.payment_received',
        'announcement.reminder',
      ],
    };
  }

  async sendTemplateMessage(input: OutboundMessageInput): Promise<OutboundMessageResult> {
    const { providerMode } = this.getProviderStatus();
    const externalMessageId = `msg_${input.channel}_${randomBytes(6).toString('hex')}`;

    if (input.simulateFailure) {
      return {
        providerMode,
        deliveryStatus: 'failed',
        externalMessageId,
        errorMessage: 'Simulated Meta Cloud API 131026: recipient unreachable',
      };
    }

    if (providerMode === 'live' && input.channel === 'whatsapp' && typeof fetch === 'function') {
      try {
        const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
        const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
        const token = process.env.WHATSAPP_API_TOKEN!;
        const recipient = input.recipientRef.replace(/[^\d]/g, '');
        const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: recipient || input.recipientRef,
            type: 'text',
            text: { body: input.bodyPreview },
          }),
        });
        if (!res.ok) {
          return {
            providerMode: 'live',
            deliveryStatus: 'failed',
            externalMessageId,
            errorMessage: `WhatsApp Cloud API HTTP ${res.status}`,
          };
        }
        const json = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }> } | null;
        return {
          providerMode: 'live',
          deliveryStatus: 'queued',
          externalMessageId: json?.messages?.[0]?.id || externalMessageId,
          errorMessage: null,
        };
      } catch (err) {
        return {
          providerMode: 'live',
          deliveryStatus: 'failed',
          externalMessageId,
          errorMessage: err instanceof Error ? err.message : 'Network error calling WhatsApp Cloud API',
        };
      }
    }

    return {
      providerMode: 'sandbox',
      deliveryStatus: 'delivered_sandbox',
      externalMessageId,
      errorMessage: null,
    };
  }
}

export function hashSecret(raw: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(raw, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(raw: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const candidate = scryptSync(raw, salt, 32);
  const expected = Buffer.from(keyHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function signWebhookPayload(rawBody: string, secret: string): string {
  const digest = createHmac('sha256', secret || 'sandbox-webhook-signing-key')
    .update(rawBody, 'utf8')
    .digest('hex');
  return `sha256=${digest}`;
}

export function verifyWebhookHmac(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const cleanSig = signatureHeader.replace(/^sha256=/i, '').trim();
  const expectedHex = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(cleanSig, 'utf8');
  const b = Buffer.from(expectedHex, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

import {
  buildWebhookPayloadEnvelope,
  computeWebhookHealthSummary,
  computeWhatsAppHealthSummary,
  createDefaultWebhookSubscriptions,
  createInitialExpansionState,
  createInitialPortalState,
  resolveWebhookIntegrationForEvent,
  simulateWebhookRetry,
  simulateWhatsAppStatusTransition,
  WHATSAPP_TEMPLATE_CATALOG,
  type ExpansionMessageLog,
  type ExpansionWebhookDelivery,
  type PortalExcuseRequest,
  type PortalExcuseStatus,
  type PortalExcuseType,
  type PortalHomeworkItem,
  type PortalWorkspaceState,
  type WebhookEndpointConfig,
  type WebhookEventType,
} from '@manara/domain';

export class WhatsAppDispatchBroker {
  private readonly logsByTenant = new Map<string, ExpansionMessageLog[]>();

  private ensureTenantLogs(tenantId: string): ExpansionMessageLog[] {
    let logs = this.logsByTenant.get(tenantId);
    if (!logs) {
      logs = [...createInitialExpansionState().messageLogs];
      this.logsByTenant.set(tenantId, logs);
    }
    return logs;
  }

  list(tenantId: string) {
    const messages = this.ensureTenantLogs(tenantId);
    return {
      messages,
      health: computeWhatsAppHealthSummary(messages),
      templates: WHATSAPP_TEMPLATE_CATALOG,
    };
  }

  record(
    tenantId: string,
    input: {
      id?: string;
      channel?: 'whatsapp_sandbox' | 'portal' | 'sms_sandbox';
      templateCode: string;
      recipientLabel: string;
      bodyPreview: string;
      status: ExpansionMessageLog['status'];
      providerMode?: 'sandbox' | 'live';
      externalMessageId?: string;
      lastError?: string | null;
      triggerEvent?: string;
    }
  ): ExpansionMessageLog {
    const logs = this.ensureTenantLogs(tenantId);
    const nowIso = new Date().toISOString();
    const entry: ExpansionMessageLog = {
      id: input.id || `msg-${Date.now()}-${randomBytes(3).toString('hex')}`,
      channel: input.channel ?? 'whatsapp_sandbox',
      templateCode: input.templateCode,
      recipientLabel: input.recipientLabel,
      bodyPreview: input.bodyPreview,
      status: input.status,
      createdAt: nowIso,
      updatedAt: nowIso,
      providerMode: input.providerMode ?? 'sandbox',
      externalMessageId: input.externalMessageId,
      retryCount: 0,
      lastError: input.lastError ?? null,
      triggerEvent: input.triggerEvent,
    };
    this.logsByTenant.set(tenantId, [entry, ...logs].slice(0, 120));
    return entry;
  }

  transitionStatus(
    tenantId: string,
    messageId: string,
    targetStatus: 'delivered_sandbox' | 'read' | 'failed',
    errorMessage?: string
  ): ExpansionMessageLog | null {
    const logs = this.ensureTenantLogs(tenantId);
    const existing = logs.find((item) => item.id === messageId);
    if (!existing) return null;
    const updated = simulateWhatsAppStatusTransition(existing, targetStatus, { errorMessage });
    this.logsByTenant.set(
      tenantId,
      logs.map((item) => (item.id === messageId ? updated : item))
    );
    return updated;
  }
}

export class WebhookDeliveryBroker {
  private readonly deliveriesByTenant = new Map<string, ExpansionWebhookDelivery[]>();
  private readonly subscriptionsByTenant = new Map<string, WebhookEndpointConfig[]>();

  private ensureTenantData(tenantId: string): {
    deliveries: ExpansionWebhookDelivery[];
    subscriptions: WebhookEndpointConfig[];
  } {
    let deliveries = this.deliveriesByTenant.get(tenantId);
    if (!deliveries) {
      deliveries = [...(createInitialExpansionState().webhookDeliveries ?? [])];
      this.deliveriesByTenant.set(tenantId, deliveries);
    }
    let subscriptions = this.subscriptionsByTenant.get(tenantId);
    if (!subscriptions) {
      subscriptions = createDefaultWebhookSubscriptions();
      this.subscriptionsByTenant.set(tenantId, subscriptions);
    }
    return { deliveries, subscriptions };
  }

  list(tenantId: string) {
    const { deliveries, subscriptions } = this.ensureTenantData(tenantId);
    return {
      deliveries,
      subscriptions,
      health: computeWebhookHealthSummary(deliveries),
    };
  }

  toggleSubscription(tenantId: string, subscriptionId: string) {
    const { subscriptions } = this.ensureTenantData(tenantId);
    const updated = subscriptions.map((sub) =>
      sub.id === subscriptionId ? { ...sub, active: !sub.active } : sub
    );
    this.subscriptionsByTenant.set(tenantId, updated);
    return updated.find((s) => s.id === subscriptionId) ?? null;
  }

  dispatchOrSimulate(
    tenantId: string,
    input: {
      eventType: WebhookEventType;
      endpointUrl?: string;
      integrationName?: string;
      summary?: string;
      forceFail?: boolean;
      simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504;
      data?: Record<string, unknown>;
    }
  ): ExpansionWebhookDelivery {
    const { deliveries } = this.ensureTenantData(tenantId);
    const nowIso = new Date().toISOString();
    const id = `wh-${Date.now()}-${randomBytes(3).toString('hex')}`;
    const resolved = resolveWebhookIntegrationForEvent(input.eventType);
    const endpointUrl = input.endpointUrl?.trim() || resolved.endpointUrl;
    const integrationName = input.integrationName?.trim() || resolved.integrationName;
    const summary =
      input.summary?.trim() ||
      (input.forceFail
        ? `Simulated downstream failure for ${input.eventType}`
        : `Dispatched ${input.eventType} integration webhook`);
    const payloadJson = buildWebhookPayloadEnvelope({
      deliveryId: id,
      eventType: input.eventType,
      summary,
      timestampIso: nowIso,
      data: input.data,
    });
    const rawBody = JSON.stringify(payloadJson);
    const signatureHeader = signWebhookPayload(
      rawBody,
      process.env.WEBHOOK_SIGNING_SECRET || 'sandbox-manara-erp-webhook-key'
    );
    const failStatus = input.simulatedHttpStatus ?? 503;
    const delivery: ExpansionWebhookDelivery = input.forceFail
      ? {
          id,
          integrationName,
          eventType: input.eventType,
          endpointUrl,
          payloadSummary: summary,
          status: 'failed',
          httpStatus: failStatus,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: failStatus === 504 ? 4950 : 2180,
          lastAttemptAt: nowIso,
          nextRetryAt: new Date(Date.now() + 60_000).toISOString(),
          errorMessage: `HTTP ${failStatus} — simulated downstream outage`,
          signatureHeader,
          payloadJson,
          attemptHistory: [
            {
              attempt: 1,
              httpStatus: failStatus,
              status: 'failed',
              latencyMs: failStatus === 504 ? 4950 : 2180,
              timestamp: nowIso,
              note: `HTTP ${failStatus} — simulated downstream outage`,
            },
          ],
        }
      : {
          id,
          integrationName,
          eventType: input.eventType,
          endpointUrl,
          payloadSummary: summary,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 108,
          lastAttemptAt: nowIso,
          nextRetryAt: null,
          errorMessage: null,
          signatureHeader,
          payloadJson,
          attemptHistory: [
            {
              attempt: 1,
              httpStatus: 200,
              status: 'delivered',
              latencyMs: 108,
              timestamp: nowIso,
              note: 'HTTP 200 OK acknowledged',
            },
          ],
        };

    this.deliveriesByTenant.set(tenantId, [delivery, ...deliveries].slice(0, 100));
    return delivery;
  }

  retryOne(
    tenantId: string,
    deliveryId: string,
    options?: { forceFail?: boolean; simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504 }
  ): ExpansionWebhookDelivery | null {
    const { deliveries } = this.ensureTenantData(tenantId);
    const existing = deliveries.find((d) => d.id === deliveryId);
    if (!existing) return null;
    const updated = simulateWebhookRetry(existing, {
      forceFail: options?.forceFail,
      simulatedHttpStatus: options?.simulatedHttpStatus,
      nowIso: new Date().toISOString(),
    });
    this.deliveriesByTenant.set(
      tenantId,
      deliveries.map((d) => (d.id === deliveryId ? updated : d))
    );
    return updated;
  }

  retryAllFailed(tenantId: string): { retriedCount: number; deliveries: ExpansionWebhookDelivery[] } {
    const { deliveries } = this.ensureTenantData(tenantId);
    const nowIso = new Date().toISOString();
    let retriedCount = 0;
    const next = deliveries.map((d) => {
      if (d.status === 'delivered') return d;
      retriedCount += 1;
      return simulateWebhookRetry(d, { forceFail: false, nowIso });
    });
    this.deliveriesByTenant.set(tenantId, next);
    return { retriedCount, deliveries: next };
  }
}

export class PortalWorkspaceBroker {
  private readonly portalByTenant = new Map<string, PortalWorkspaceState>();

  private ensureTenant(tenantId: string): PortalWorkspaceState {
    let state = this.portalByTenant.get(tenantId);
    if (!state) {
      state = createInitialPortalState();
      this.portalByTenant.set(tenantId, state);
    }
    return state;
  }

  getSnapshot(tenantId: string): PortalWorkspaceState {
    return this.ensureTenant(tenantId);
  }

  submitExcuse(
    tenantId: string,
    input: {
      studentId: string;
      studentNameEn: string;
      studentNameAr: string;
      guardianId?: string | null;
      guardianNameEn?: string | null;
      guardianNameAr?: string | null;
      type: PortalExcuseType;
      targetDate: string;
      pickupTime?: string | null;
      reason: string;
    }
  ): PortalExcuseRequest {
    const state = this.ensureTenant(tenantId);
    const created: PortalExcuseRequest = {
      id: `exc-${Date.now()}-${randomBytes(2).toString('hex')}`,
      studentId: input.studentId,
      studentNameEn: input.studentNameEn,
      studentNameAr: input.studentNameAr,
      guardianId: input.guardianId ?? null,
      guardianNameEn: input.guardianNameEn ?? null,
      guardianNameAr: input.guardianNameAr ?? null,
      type: input.type,
      targetDate: input.targetDate,
      pickupTime: input.pickupTime ?? null,
      reason: input.reason.trim(),
      status: 'pending',
      reviewerNote: null,
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
    };
    this.portalByTenant.set(tenantId, {
      ...state,
      excuses: [created, ...state.excuses],
    });
    return created;
  }

  reviewExcuse(
    tenantId: string,
    excuseId: string,
    decision: Exclude<PortalExcuseStatus, 'pending'>,
    reviewerNote?: string
  ): PortalExcuseRequest | null {
    const state = this.ensureTenant(tenantId);
    const existing = state.excuses.find((e) => e.id === excuseId);
    if (!existing) return null;
    const updated: PortalExcuseRequest = {
      ...existing,
      status: decision,
      reviewerNote: reviewerNote?.trim() || (decision === 'approved' ? 'Approved by Administration' : 'Declined by Administration'),
      reviewedAt: new Date().toISOString(),
    };
    this.portalByTenant.set(tenantId, {
      ...state,
      excuses: state.excuses.map((e) => (e.id === excuseId ? updated : e)),
    });
    return updated;
  }

  toggleHomework(tenantId: string, homeworkId: string): PortalHomeworkItem | null {
    const state = this.ensureTenant(tenantId);
    const existing = state.homework.find((h) => h.id === homeworkId);
    if (!existing) return null;
    const nextStatus = existing.status === 'pending' ? 'submitted' : 'pending';
    const updated: PortalHomeworkItem = {
      ...existing,
      status: nextStatus,
      completedAt: nextStatus === 'submitted' ? new Date().toISOString() : null,
    };
    this.portalByTenant.set(tenantId, {
      ...state,
      homework: state.homework.map((h) => (h.id === homeworkId ? updated : h)),
    });
    return updated;
  }

  acknowledgeAnnouncement(tenantId: string, announcementId: string): { announcementId: string; acknowledgedAt: string } {
    const state = this.ensureTenant(tenantId);
    const acknowledgedAt = new Date().toISOString();
    this.portalByTenant.set(tenantId, {
      ...state,
      acknowledgedAnnouncementIds: {
        ...state.acknowledgedAnnouncementIds,
        [announcementId]: acknowledgedAt,
      },
    });
    return { announcementId, acknowledgedAt };
  }
}

export interface TripDeltaEvent {
  type: 'trip:status' | 'trip:ping' | 'trip:boarding';
  tenantId: string;
  branchId: string;
  tripId: string;
  payload: Record<string, unknown>;
  emittedAt: string;
}

/**
 * In-process broadcast broker scoped strictly by tenantId + branchId.
 * Replace with Redis Pub/Sub adapter for horizontally scaled multi-node API deployments.
 */
export class TripStreamBroker {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  publish(event: TripDeltaEvent): void {
    this.emitter.emit(`trip:${event.tenantId}`, event);
  }

  subscribe(tenantId: string, branchIds: string[], listener: (event: TripDeltaEvent) => void): () => void {
    const allowed = new Set(branchIds);
    const handler = (event: TripDeltaEvent) => {
      if (allowed.size === 0 || allowed.has(event.branchId)) {
        listener(event);
      }
    };
    const channel = `trip:${tenantId}`;
    this.emitter.on(channel, handler);
    return () => {
      this.emitter.off(channel, handler);
    };
  }
}
