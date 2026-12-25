import net from 'node:net';
import tls from 'node:tls';
import type { HealthStatus } from '@manara/contracts';

export type CheckState = 'up' | 'down' | 'unconfigured';

export interface EvaluateHealthOptions {
  databaseUrl?: string;
  redisUrl?: string;
  checkDatabase?: () => Promise<boolean>;
  databaseTimeoutMs?: number;
  checkRedis?: (redisUrl: string) => Promise<CheckState>;
}

function encodeRespCommand(parts: string[]): string {
  const chunks = [`*${parts.length}\r\n`];
  for (const part of parts) {
    const byteLength = Buffer.byteLength(part, 'utf8');
    chunks.push(`$${byteLength}\r\n${part}\r\n`);
  }
  return chunks.join('');
}

export async function pingRedisTcp(redisUrl: string, timeoutMs = 2000): Promise<'up' | 'down'> {
  let parsed: URL;
  try {
    parsed = new URL(redisUrl);
  } catch {
    return 'down';
  }

  if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
    return 'down';
  }

  const host = parsed.hostname;
  if (!host) {
    return 'down';
  }

  const port = parsed.port ? Number(parsed.port) : 6379;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return 'down';
  }

  const password = parsed.password ? decodeURIComponent(parsed.password) : '';
  const username = parsed.username ? decodeURIComponent(parsed.username) : '';

  return await new Promise<'up' | 'down'>((resolve) => {
    let settled = false;
    let buffer = '';
    let expectedOkBeforePong = false;

    const socket =
      parsed.protocol === 'rediss:'
        ? tls.connect({ host, port, servername: host })
        : net.createConnection({ host, port });

    const finish = (result: 'up' | 'down') => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.on('error', () => {});
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);

    socket.on('timeout', () => finish('down'));
    socket.on('error', () => finish('down'));
    socket.on('close', () => finish('down'));

    const onConnected = () => {
      let payload = '';
      if (username && password) {
        expectedOkBeforePong = true;
        payload += encodeRespCommand(['AUTH', username, password]);
      } else if (password) {
        expectedOkBeforePong = true;
        payload += encodeRespCommand(['AUTH', password]);
      }
      payload += encodeRespCommand(['PING']);
      socket.write(payload);
    };

    if (parsed.protocol === 'rediss:') {
      socket.once('secureConnect', onConnected);
    } else {
      socket.once('connect', onConnected);
    }

    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line) continue;
        if (line.startsWith('-')) {
          finish('down');
          return;
        }
        if (expectedOkBeforePong && line === '+OK') {
          expectedOkBeforePong = false;
          continue;
        }
        if (line === '+PONG') {
          finish('up');
          return;
        }
      }
    });
  });
}

export function isSystemReady(status: HealthStatus): boolean {
  return status.checks.database === 'up' && status.checks.redis !== 'down';
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`Health check timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );
    operation.then(
      (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

export async function evaluateSystemHealth(
  options: EvaluateHealthOptions,
): Promise<HealthStatus> {
  let database: CheckState = 'unconfigured';
  if (options.databaseUrl) {
    if (options.checkDatabase) {
      try {
        database = (await withTimeout(options.checkDatabase(), options.databaseTimeoutMs ?? 2000)) ? 'up' : 'down';
      } catch {
        database = 'down';
      }
    } else {
      database = 'down';
    }
  }

  let redis: CheckState = 'unconfigured';
  if (options.redisUrl) {
    try {
      redis = options.checkRedis
        ? await options.checkRedis(options.redisUrl)
        : await pingRedisTcp(options.redisUrl);
    } catch {
      redis = 'down';
    }
  }

  return {
    status: database !== 'up' || redis === 'down' ? 'degraded' : 'ok',
    service: 'manara-erp-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    checks: {
      database,
      redis,
    },
  };
}
