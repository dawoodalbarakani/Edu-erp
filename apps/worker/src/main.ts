import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaClient } from '@manara/database';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: null });
const prisma = new PrismaClient();
const queue = new Queue('momken-jobs', { connection });

type OutboxRelayPayload = { tenantId: string; eventId: string };
type NotificationPayload = {
  tenantId: string;
  eventId: string;
  userId: string;
  titleEn: string;
  titleAr: string;
  body: string;
  channel?: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

async function sweepOutbox() {
  const now = new Date();
  const events = await prisma.outboxEvent.findMany({
    where: {
      OR: [
        { status: 'pending', nextRetryAt: { lte: now } },
        { status: 'processing', nextRetryAt: { lte: now } },
      ],
    },
    select: { id: true, tenantId: true },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });

  await Promise.all(events.map((event) => queue.add(
    'outbox.relay',
    { tenantId: event.tenantId, eventId: event.id } satisfies OutboxRelayPayload,
    {
      jobId: `outbox-relay-${event.id}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: true,
      removeOnFail: true,
    },
  )));
  return { enqueued: events.length };
}

async function relayOutbox(payload: OutboxRelayPayload) {
  if (!payload.tenantId || !payload.eventId) throw new Error('Outbox relay requires tenantId and eventId.');
  const now = new Date();
  const dueFilter = {
    id: payload.eventId,
    tenantId: payload.tenantId,
    OR: [
      { status: 'pending', nextRetryAt: { lte: now } },
      { status: 'processing', nextRetryAt: { lte: now } },
    ],
  };
  const event = await prisma.outboxEvent.findFirst({ where: dueFilter });
  if (!event) return { skipped: true, reason: 'Event is not due or was already claimed.' };

  const claimed = await prisma.outboxEvent.updateMany({
    where: dueFilter,
    data: {
      status: 'processing',
      attempts: { increment: 1 },
      nextRetryAt: new Date(now.getTime() + 5 * 60_000),
    },
  });
  if (claimed.count !== 1) return { skipped: true, reason: 'Another worker claimed this event.' };

  try {
    if (event.eventType !== 'notification.dispatch') {
      throw new Error(`No outbox handler is registered for event type "${event.eventType}".`);
    }
    await queue.add(
      event.eventType,
      { ...asRecord(event.payloadJson), tenantId: event.tenantId, eventId: event.id },
      {
        jobId: `outbox-event-${event.id}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
    await prisma.outboxEvent.updateMany({
      where: { id: event.id, tenantId: event.tenantId, status: 'processing' },
      data: { status: 'processed', processedAt: new Date(), lastError: null },
    });
    return { dispatched: true, eventId: event.id };
  } catch (error) {
    const attempts = event.attempts + 1;
    const terminal = attempts >= 8;
    const delay = Math.min(60 * 60_000, 1_000 * 2 ** Math.min(attempts, 12));
    await prisma.outboxEvent.updateMany({
      where: { id: event.id, tenantId: event.tenantId, status: 'processing' },
      data: {
        status: terminal ? 'failed' : 'pending',
        nextRetryAt: new Date(Date.now() + delay),
        lastError: error instanceof Error ? error.message.slice(0, 2_000) : 'Unknown outbox relay failure',
      },
    });
    throw error;
  }
}

async function dispatchNotification(payload: NotificationPayload) {
  const { tenantId, eventId, userId, titleEn, titleAr, body } = payload;
  const channel = payload.channel ?? 'in_app';
  if (!tenantId || !eventId || !userId || !titleEn || !titleAr || !body) {
    throw new Error('Notification payload is incomplete.');
  }
  if (channel !== 'in_app') throw new Error(`Unsupported notification channel "${channel}".`);

  const recipient = await prisma.tenantMembership.findFirst({
    where: {
      tenantId,
      userId,
      status: 'active',
      tenant: { status: 'active' },
      user: { isActive: true },
    },
    select: { id: true },
  });
  if (!recipient) throw new Error('Notification recipient is not an active member of this tenant.');

  const id = `notification-${eventId}`;
  await prisma.notification.upsert({
    where: { id },
    update: { titleEn, titleAr, body, channel, status: 'sent' },
    create: { id, tenantId, userId, titleEn, titleAr, body, channel, status: 'sent' },
  });
  return { delivered: true, notificationId: id };
}

const worker = new Worker('momken-jobs', async (job: Job) => {
  switch (job.name) {
    case 'outbox.relay.sweep':
      return sweepOutbox();
    case 'outbox.relay':
      return relayOutbox(job.data as OutboxRelayPayload);
    case 'notification.dispatch':
      return dispatchNotification(job.data as NotificationPayload);
    case 'document.scan':
      return { status: 'pending_scan', reason: 'No antivirus scanner is configured; the file was not marked clean.' };
    case 'pdf.generate':
    case 'import.bulk':
      throw new Error(`The "${job.name}" processor is not configured; the job was not reported as complete.`);
    case 'approval.sla.escalate':
    case 'alerts.overdue-fees':
    case 'alerts.low-attendance':
      return { skipped: true, reason: 'The corresponding workflow/alert processor is not configured.' };
    default:
      throw new Error(`Unsupported worker job "${job.name}".`);
  }
}, { connection, concurrency: 10 });

worker.on('completed', (job) => {
  console.log(JSON.stringify({ level: 'info', event: 'job.completed', jobId: job.id, name: job.name }));
});
worker.on('failed', async (job, error) => {
  console.error(JSON.stringify({ level: 'error', event: 'job.failed', jobId: job?.id, name: job?.name, error: error.message }));
  if (job?.name === 'notification.dispatch' && job.data?.eventId && job.data?.tenantId) {
    const maxAttempts = Number(job.opts.attempts ?? 1);
    if (job.attemptsMade >= maxAttempts) {
      await prisma.outboxEvent.updateMany({
        where: { id: String(job.data.eventId), tenantId: String(job.data.tenantId), status: { in: ['processing', 'processed'] } },
        data: { status: 'failed', processedAt: null, nextRetryAt: new Date(), lastError: error.message.slice(0, 2_000) },
      }).catch((updateError) => {
        console.error(JSON.stringify({ level: 'error', event: 'outbox.failure_update_failed', error: String(updateError) }));
      });
    }
  }
});
worker.on('error', (error) => console.error(JSON.stringify({ level: 'error', event: 'worker.error', error: error.message })));

async function shutdown() {
  await worker.close();
  await queue.close();
  await prisma.$disconnect();
  await connection.quit();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());

console.log('Momken ERP worker started');
