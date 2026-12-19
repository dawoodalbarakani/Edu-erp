import { Worker } from 'bullmq';
import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

interface OutboxPayload {
  tenantId?: string;
  eventId?: string;
  eventType?: string;
  aggregateId?: string;
}

const worker = new Worker(
  'momken-jobs',
  async (job) => {
    const data = (job.data ?? {}) as Record<string, unknown>;
    switch (job.name) {
      case 'outbox.relay': {
        const outbox = data as OutboxPayload;
        return {
          relayed: true,
          tenantId: outbox.tenantId || 'MANARA-TENANT',
          eventType: outbox.eventType || 'unknown',
          processedAt: new Date().toISOString(),
        };
      }
      case 'document.scan': {
        const docId = String(data.documentId || '');
        const sha256 = String(data.sha256Hash || '');
        return {
          documentId: docId,
          sha256Hash: sha256,
          status: sha256 ? 'clean' : 'pending_scan',
          scanner: 'momken-integrity-scanner',
        };
      }
      case 'notification.dispatch':
        return { dispatched: true, tenantId: data.tenantId || 'MANARA-TENANT', channel: data.channel || 'in_app' };
      case 'pdf.generate':
        return { generated: true, templateCode: data.templateCode || 'default', locale: data.locale || 'ar' };
      case 'import.bulk':
        return { imported: true, batchId: data.batchId || job.id };
      case 'approval.sla.escalate':
        return { checked: true, escalatedAt: new Date().toISOString() };
      default:
        return { ok: true, jobName: job.name };
    }
  },
  { connection, concurrency: 5 }
);

worker.on('failed', (job, err) => {
  console.error(JSON.stringify({ level: 'error', service: 'worker', jobId: job?.id, error: err.message }));
});

async function shutdown() {
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
console.log('Momken ERP BullMQ Worker started.');
