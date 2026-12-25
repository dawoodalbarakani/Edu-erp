import assert from 'node:assert/strict';
import net from 'node:net';
import test from 'node:test';
import { evaluateSystemHealth, isSystemReady, pingRedisTcp } from './health-check';

function startMockRedisServer(options?: { requirePassword?: string }) {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => {
      sockets.delete(socket);
    });
    socket.on('error', () => {});

    let buffer = '';
    let authenticated = !options?.requirePassword;

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (buffer.length > 0) {
        if (!buffer.startsWith('*')) break;
        const lines = buffer.split('\r\n');
        const argCount = Number(lines[0].slice(1));
        if (!Number.isInteger(argCount) || lines.length < 1 + argCount * 2 + 1) {
          break;
        }
        const args: string[] = [];
        let index = 1;
        for (let i = 0; i < argCount; i++) {
          index++; // $len
          args.push(lines[index] ?? '');
          index++;
        }
        buffer = lines.slice(index).join('\r\n');

        const cmd = (args[0] ?? '').toUpperCase();
        if (cmd === 'AUTH') {
          const password = args.length >= 3 ? args[2] : args[1];
          if (password === options?.requirePassword) {
            authenticated = true;
            socket.write('+OK\r\n');
          } else {
            socket.write('-ERR invalid password\r\n');
          }
        } else if (cmd === 'PING') {
          if (!authenticated) {
            socket.write('-NOAUTH Authentication required.\r\n');
          } else {
            socket.write('+PONG\r\n');
          }
        }
      }
    });
  });

  const close = async () => {
    for (const socket of sockets) {
      socket.destroy();
    }
    sockets.clear();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return new Promise<{ server: net.Server; port: number; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      resolve({ server, port: address.port, close });
    });
  });
}

test('evaluateSystemHealth is degraded and not ready when the required database is unconfigured', async () => {
  const result = await evaluateSystemHealth({});
  assert.equal(result.status, 'degraded');
  assert.equal(result.service, 'manara-erp-api');
  assert.equal(result.checks.database, 'unconfigured');
  assert.equal(result.checks.redis, 'unconfigured');
  assert.equal(isSystemReady(result), false);
});

test('evaluateSystemHealth verifies healthy PostgreSQL and Redis socket', async () => {
  const { port, close } = await startMockRedisServer();
  try {
    const result = await evaluateSystemHealth({
      databaseUrl: 'postgresql://user:pass@localhost:5432/manara',
      redisUrl: `redis://127.0.0.1:${port}`,
      checkDatabase: async () => true,
    });
    assert.equal(result.status, 'ok');
    assert.equal(result.checks.database, 'up');
    assert.equal(result.checks.redis, 'up');
    assert.equal(isSystemReady(result), true);
  } finally {
    await close();
  }
});

test('pingRedisTcp supports AUTH credentials and rejects bad passwords', async () => {
  const { port, close } = await startMockRedisServer({ requirePassword: 'secret-pass' });
  try {
    const okState = await pingRedisTcp(`redis://:secret-pass@127.0.0.1:${port}`, 1000);
    assert.equal(okState, 'up');

    const badState = await pingRedisTcp(`redis://:wrong-pass@127.0.0.1:${port}`, 1000);
    assert.equal(badState, 'down');
  } finally {
    await close();
  }
});

test('evaluateSystemHealth marks system degraded when Redis is unreachable', async () => {
  const tempServer = net.createServer();
  await new Promise<void>((resolve) => tempServer.listen(0, '127.0.0.1', resolve));
  const address = tempServer.address();
  assert.ok(address && typeof address === 'object');
  const closedPort = address.port;
  await new Promise<void>((resolve) => tempServer.close(() => resolve()));

  const result = await evaluateSystemHealth({
    databaseUrl: 'postgresql://user:pass@localhost:5432/manara',
    redisUrl: `redis://127.0.0.1:${closedPort}`,
    checkDatabase: async () => true,
  });

  assert.equal(result.status, 'degraded');
  assert.equal(result.checks.database, 'up');
  assert.equal(result.checks.redis, 'down');
  assert.equal(isSystemReady(result), false);
});

test('pingRedisTcp returns down on invalid Redis URL schemes', async () => {
  assert.equal(await pingRedisTcp('http://127.0.0.1:6379', 500), 'down');
  assert.equal(await pingRedisTcp('not-a-url', 500), 'down');
});

test('evaluateSystemHealth marks system degraded when PostgreSQL probe fails', async () => {
  const { port, close } = await startMockRedisServer();
  try {
    const result = await evaluateSystemHealth({
      databaseUrl: 'postgresql://user:pass@localhost:5432/manara',
      redisUrl: `redis://127.0.0.1:${port}`,
      checkDatabase: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    assert.equal(result.status, 'degraded');
    assert.equal(result.checks.database, 'down');
    assert.equal(result.checks.redis, 'up');
    assert.equal(isSystemReady(result), false);
  } finally {
    await close();
  }
});

test('evaluateSystemHealth marks a timed-out PostgreSQL probe as down', async () => {
  const result = await evaluateSystemHealth({
    databaseUrl: 'postgresql://user:pass@localhost:5432/manara',
    databaseTimeoutMs: 10,
    checkDatabase: () => new Promise<boolean>(() => {}),
  });

  assert.equal(result.status, 'degraded');
  assert.equal(result.checks.database, 'down');
  assert.equal(isSystemReady(result), false);
});
