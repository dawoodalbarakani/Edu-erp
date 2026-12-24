import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  PortalWorkspaceBroker,
  SandboxMessagingAdapter,
  TripStreamBroker,
  WebhookDeliveryBroker,
  WhatsAppDispatchBroker,
  hashSecret,
  signWebhookPayload,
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
  assert.equal(verifyWebhookHmac(body, signWebhookPayload(body, secret), secret), true);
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

test('SandboxMessagingAdapter delivers in sandbox mode, reports status, and simulates failures cleanly', async () => {
  const adapter = new SandboxMessagingAdapter();
  const status = adapter.getProviderStatus();
  assert.equal(status.providerMode, 'sandbox');
  assert.ok(status.automatedTriggers.includes('admission.status_changed'));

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

  const failRes = await adapter.sendTemplateMessage({
    tenantId: 'tenant-a',
    channel: 'whatsapp',
    templateCode: 'admission_status_update',
    recipientRef: '+966500000000',
    bodyPreview: 'Status updated.',
    simulateFailure: true,
  });
  assert.equal(failRes.deliveryStatus, 'failed');
  assert.ok(failRes.errorMessage?.includes('131026'));
});

test('WhatsAppDispatchBroker isolates tenants and tracks simulated failures, retries, and read receipts', () => {
  const broker = new WhatsAppDispatchBroker();
  const created = broker.record('tenant-a', {
    templateCode: 'admission_status_update',
    recipientLabel: '+966500001234',
    bodyPreview: 'Application approved.',
    status: 'failed',
    providerMode: 'sandbox',
    externalMessageId: 'msg_test_1',
    lastError: 'Simulated 131026',
    triggerEvent: 'admission.status_changed',
  });
  assert.equal(broker.list('tenant-b').messages.some((m) => m.id === created.id), false);

  const retried = broker.transitionStatus('tenant-a', created.id, 'delivered_sandbox');
  assert.equal(retried?.status, 'delivered_sandbox');
  assert.equal(retried?.retryCount, 1);
  assert.equal(retried?.lastError, null);

  const read = broker.transitionStatus('tenant-a', created.id, 'read');
  assert.equal(read?.status, 'read');
  assert.ok(broker.list('tenant-a').health.read >= 1);
});

test('WebhookDeliveryBroker isolates tenants and handles simulate + retry workflows', () => {
  const broker = new WebhookDeliveryBroker();
  const initialA = broker.list('tenant-a');
  assert.ok(initialA.deliveries.length >= 5);

  const failed = broker.dispatchOrSimulate('tenant-a', {
    eventType: 'finance.invoice_posted',
    forceFail: true,
    simulatedHttpStatus: 503,
    summary: 'Simulated invoice failure',
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.httpStatus, 503);
  assert.ok(failed.signatureHeader?.startsWith('sha256='));

  // Tenant B remains unaffected
  const initialB = broker.list('tenant-b');
  assert.equal(initialB.deliveries.some((d) => d.id === failed.id), false);

  const retried = broker.retryOne('tenant-a', failed.id, { forceFail: false });
  assert.equal(retried?.status, 'delivered');
  assert.equal(retried?.httpStatus, 200);
  assert.equal(retried?.attemptHistory?.length, 2);

  const bulk = broker.retryAllFailed('tenant-a');
  assert.ok(bulk.retriedCount >= 2);
  assert.equal(broker.list('tenant-a').health.failed, 0);
});

test('PortalWorkspaceBroker isolates tenants and handles excuses, homework, and announcements', () => {
  const portal = new PortalWorkspaceBroker();
  const created = portal.submitExcuse('tenant-a', {
    studentId: 'stu-001',
    studentNameEn: 'Layla Al-Rashid',
    studentNameAr: 'ليلى الراشد',
    guardianId: 'grd-001',
    type: 'medical',
    targetDate: '2026-12-26',
    reason: 'Clinic checkup',
  });
  assert.equal(created.status, 'pending');
  assert.equal(portal.getSnapshot('tenant-b').excuses.some((e) => e.id === created.id), false);

  const reviewed = portal.reviewExcuse('tenant-a', created.id, 'approved', 'Clinic note verified');
  assert.equal(reviewed?.status, 'approved');

  const hw = portal.toggleHomework('tenant-a', 'hw-1');
  assert.equal(hw?.status, 'submitted');

  const ack = portal.acknowledgeAnnouncement('tenant-a', 'ann-1');
  assert.equal(ack.announcementId, 'ann-1');
  assert.ok(portal.getSnapshot('tenant-a').acknowledgedAnnouncementIds['ann-1']);
});
