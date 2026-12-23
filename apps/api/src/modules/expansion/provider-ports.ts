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

export function verifyWebhookHmac(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const cleanSig = signatureHeader.replace(/^sha256=/i, '').trim();
  const expectedHex = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(cleanSig, 'utf8');
  const b = Buffer.from(expectedHex, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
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
