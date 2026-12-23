import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  SandboxMessagingAdapter,
  TripStreamBroker,
  hashSecret,
  verifySecret,
  verifyWebhookHmac,
} from './provider-ports';

test('hashSecret and verifySecret validate matching secrets and reject tampering', () => {
  const hash = hashSecret('sec_demo_value_123');
  assert.ok(hash.includes(':'));
  assert.equal(verifySecret('sec_demo_value_123', hash), true);
  assert.equal(verifySecret('sec_wrong_value_999', hash), false);
});

test('verifyWebhookHmac validates sha256 signatures using constant-time comparison', () => {
  const body = JSON.stringify({ deviceCode: 'GATE-1', externalUserCode: 'STU-101' });
  const secret = 'test-webhook-secret';
  const sig = `sha256=${createHmac('sha256', secret).update(body, 'utf8').digest('hex')}`;
  assert.equal(verifyWebhookHmac(body, sig, secret), true);
  assert.equal(verifyWebhookHmac(body, 'sha256=bad', secret), false);
  assert.equal(verifyWebhookHmac(body, undefined, secret), false);
});

test('TripStreamBroker isolates real-time events strictly by tenantId and branchId', () => {
  const broker = new TripStreamBroker();
  const received: string[] = [];
  const unsub = broker.subscribe('tenant-a', ['branch-1'], (evt) => {
    received.push(`${evt.tripId}:${evt.branchId}`);
  });
  broker.publish({ type: 'trip:ping', tenantId: 'tenant-a', branchId: 'branch-1', tripId: 't1', payload: {}, emittedAt: new Date().toISOString() });
  broker.publish({ type: 'trip:ping', tenantId: 'tenant-a', branchId: 'branch-2', tripId: 't2', payload: {}, emittedAt: new Date().toISOString() });
  broker.publish({ type: 'trip:ping', tenantId: 'tenant-b', branchId: 'branch-1', tripId: 't3', payload: {}, emittedAt: new Date().toISOString() });
  unsub();
  assert.deepEqual(received, ['t1:branch-1']);
});

test('SandboxMessagingAdapter delivers in sandbox mode when live env vars are unset', async () => {
  const adapter = new SandboxMessagingAdapter();
  const res = await adapter.sendTemplateMessage({
    tenantId: 'tenant-a',
    channel: 'whatsapp',
    templateCode: 'bus_boarding_alert',
    recipientRef: 'guardian:stu-1',
    bodyPreview: 'Student boarded.',
  });
  assert.equal(res.providerMode, 'sandbox');
  assert.equal(res.deliveryStatus, 'delivered_sandbox');
  assert.ok(res.externalMessageId.startsWith('msg_whatsapp_'));
});
