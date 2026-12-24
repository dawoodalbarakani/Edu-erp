import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCoreSnapshot } from '../domain/seed-core';
import { PrismaCoreRepository, type PrismaCoreClient } from './prisma-core.repository';

type DelegateOverrides = Partial<{
  findMany: (args?: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
  findFirst: (args?: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  upsert: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}>;

function createDelegate(overrides: DelegateOverrides = {}) {
  return {
    findMany: async () => [],
    findFirst: async () => null,
    upsert: async () => ({}),
    update: async () => ({}),
    create: async () => ({}),
    ...overrides,
  };
}

function createPrismaClient(overrides: {
  configuration?: DelegateOverrides;
  globalVariable?: DelegateOverrides;
  navigationItem?: DelegateOverrides;
} = {}): PrismaCoreClient {
  return {
    organization: createDelegate({ findFirst: async () => ({ id: 'org-test' }) }),
    navigationItem: createDelegate(overrides.navigationItem),
    user: createDelegate(),
    role: createDelegate(),
    session: createDelegate(),
    sequence: createDelegate(),
    configuration: createDelegate(overrides.configuration),
    approvalWorkflow: createDelegate(),
    approvalRequest: createDelegate(),
    auditLog: createDelegate(),
    globalVariable: createDelegate(overrides.globalVariable),
    localizationOverride: createDelegate(),
    systemMessage: createDelegate(),
  } as unknown as PrismaCoreClient;
}

test('PrismaCoreRepository propagates optional-domain read failures instead of returning empty data', async () => {
  const databaseError = new Error('global variable query failed');
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      globalVariable: {
        findMany: async () => {
          throw databaseError;
        },
      },
    })
  );

  await assert.rejects(repository.getSnapshot(), (error) => error === databaseError);
});

test('PrismaCoreRepository does not expose a failed configuration write through its fallback snapshot', async () => {
  const databaseError = new Error('configuration database unavailable');
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      configuration: {
        upsert: async () => {
          throw databaseError;
        },
      },
    })
  );
  const entry = {
    ...createInitialCoreSnapshot().configs[0],
    key: 'test.persistence.must_not_appear',
    branchId: 'all' as const,
    value: 'unsaved',
  };

  await assert.rejects(repository.upsertConfig(entry), (error) => error === databaseError);
  const snapshot = await repository.getSnapshot();

  assert.equal(snapshot.configs.some((config) => config.key === entry.key), false);
});

test('PrismaCoreRepository keeps fallback navigation unchanged when the database update fails', async () => {
  const databaseError = new Error('navigation database unavailable');
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      navigationItem: {
        update: async () => {
          throw databaseError;
        },
      },
    })
  );
  const original = createInitialCoreSnapshot().navigation[0];

  await assert.rejects(
    repository.updateNavigationItem(original.id, { labelEn: 'not persisted' }),
    (error) => error === databaseError
  );
  const snapshot = await repository.getSnapshot();

  assert.equal(snapshot.navigation.find((item) => item.id === original.id)?.labelEn, original.labelEn);
});
