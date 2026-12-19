import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue('manara-jobs', { connection });

async function registerSchedules() {
  await queue.add(
    'alerts.overdue-fees',
    {},
    { jobId: 'sched-overdue-fees', repeat: { pattern: '0 8 * * 0-4' }, removeOnComplete: true, attempts: 3, backoff: { type: 'exponential', delay: 5000 } }
  );
  await queue.add(
    'alerts.low-attendance',
    {},
    { jobId: 'sched-low-attendance', repeat: { pattern: '0 14 * * 0-4' }, removeOnComplete: true, attempts: 3, backoff: { type: 'exponential', delay: 5000 } }
  );
  console.log('Manara ERP repeatable schedules registered (Sun-Thu academic week).');
}

async function shutdown() {
  await queue.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
void registerSchedules();
