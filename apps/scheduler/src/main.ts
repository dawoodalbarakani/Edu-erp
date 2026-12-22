import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue('momken-jobs', { connection });

async function registerSchedules() {
  // Register only jobs with implemented worker processors. Approval SLA and
  // alert schedules are intentionally withheld until their processors exist.
  await queue.add(
    'outbox.relay.sweep',
    { scheduledAt: new Date().toISOString() },
    {
      jobId: 'sched-outbox-relay',
      repeat: { pattern: '*/1 * * * *' },
      removeOnComplete: true,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
    },
  );
  console.log('Momken ERP outbox relay schedule registered.');
}

async function closeResources() {
  await queue.close().catch(() => undefined);
  await connection.quit().catch(() => undefined);
}

async function shutdown() {
  await closeResources();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());

void registerSchedules().catch(async (error: unknown) => {
  console.error(JSON.stringify({
    level: 'error',
    event: 'scheduler.registration_failed',
    error: error instanceof Error ? error.message : String(error),
  }));
  await closeResources();
  process.exitCode = 1;
});
