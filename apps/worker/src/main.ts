import { Worker } from 'bullmq';
import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

const worker = new Worker(
  'manara-jobs',
  async (job) => {
    switch (job.name) {
      case 'notification.dispatch':
        console.log(`[worker] dispatch notification job=${job.id}`);
        return { dispatched: true };
      case 'pdf.generate':
        console.log(`[worker] generate bilingual PDF job=${job.id}`);
        return { generated: true };
      case 'import.bulk':
        console.log(`[worker] process bulk import job=${job.id}`);
        return { imported: true };
      default:
        console.log(`[worker] handled job=${job.name} id=${job.id}`);
        return { ok: true };
    }
  },
  { connection, concurrency: 5 }
);

worker.on('failed', (job, err) => {
  console.error(`[worker] failed job=${job?.id}`, err.message);
});

async function shutdown() {
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
console.log('Manara ERP BullMQ Worker started.');
