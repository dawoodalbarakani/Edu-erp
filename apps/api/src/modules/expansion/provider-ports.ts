import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';

export interface OutboundMessageInput {
  tenantId: string;
  branchId?: string;
  channel: 'whatsapp' | 'sms' | 'portal';
  templateCode: string;
  recipientRef: string;
  bodyPreview: string;
}

export interface OutboundMessageResult {
  providerMode: 'sandbox' | 'live';
  deliveryStatus: 'delivered_sandbox' | 'queued' | 'failed';
  externalMessageId: string;
}

export interface MessagingProviderPort {
  sendTemplateMessage(input: OutboundMessageInput): Promise<OutboundMessageResult>;
}

/**
 * Default sandbox messaging adapter — persists outbound templates deterministically
 * without calling external vendors or leaking credentials.
 * Swap with a Meta WhatsApp Cloud API adapter once WHATSAPP_API_TOKEN and
 * WHATSAPP_PHONE_NUMBER_ID are configured in production.
 */
export class SandboxMessagingAdapter implements MessagingProviderPort {
  async sendTemplateMessage(input: OutboundMessageInput): Promise<OutboundMessageResult> {
    const mode =
      process.env.WHATSAPP_PROVIDER_MODE === 'live' &&
      Boolean(process.env.WHATSAPP_API_TOKEN) &&
      Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID)
        ? 'live'
        : 'sandbox';
    return {
      providerMode: mode,
      deliveryStatus: mode === 'live' ? 'queued' : 'delivered_sandbox',
      externalMessageId: `msg_${input.channel}_${randomBytes(6).toString('hex')}`,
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
  createDefaultWebhookSubscriptions,
  createInitialExpansionState,
  createInitialPortalState,
  resolveWebhookIntegrationForEvent,
  simulateWebhookRetry,
  type ExpansionWebhookDelivery,
  type PortalExcuseRequest,
  type PortalExcuseStatus,
  type PortalExcuseType,
  type PortalHomeworkItem,
  type PortalWorkspaceState,
  type WebhookEndpointConfig,
  type WebhookEventType,
} from '@manara/domain';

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
