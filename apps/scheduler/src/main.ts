import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue('momken-jobs', { connection });

async function registerSchedules() {
  const jobs = [
    {
      name: 'outbox.relay.sweep',
      id: 'sched-outbox-relay',
      pattern: '*/1 * * * *',
    },
    {
      name: 'approval.sla.escalate',
      id: 'sched-approval-sla',
      pattern: '*/15 * * * *',
    },
    {
      name: 'alerts.overdue-fees',
      id: 'sched-overdue-fees',
      pattern: '0 8 * * 0-4',
    },
    {
      name: 'alerts.low-attendance',
      id: 'sched-low-attendance',
      pattern: '0 14 * * 0-4',
    },
  ];

  for (const job of jobs) {
    await queue.add(
      job.name,
      { scheduledAt: new Date().toISOString() },
      {
        jobId: job.id,
        repeat: { pattern: job.pattern },
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      }
    );
  }
  console.log('Momken ERP repeatable schedules registered (outbox relay, approval SLA, alerts).');
}

async function shutdown() {
  await queue.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
void registerSchedules();
