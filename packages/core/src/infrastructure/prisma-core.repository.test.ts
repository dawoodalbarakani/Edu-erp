import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCoreSnapshot } from '../domain/seed-core';
import { CorePersistenceUnsupportedError, PrismaCoreRepository, type PrismaCoreClient } from './prisma-core.repository';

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
  organization?: DelegateOverrides;
  role?: DelegateOverrides;
  permission?: DelegateOverrides;
  navigationItem?: DelegateOverrides;
} = {}): PrismaCoreClient {
  return {
    organization: createDelegate({ findFirst: async () => ({ id: 'org-test' }), ...overrides.organization }),
    erpModule: createDelegate(),
    navigationItem: createDelegate(overrides.navigationItem),
    systemAction: createDelegate(),
    user: createDelegate(),
    userGroup: createDelegate(),
    role: createDelegate(overrides.role),
    permission: createDelegate(overrides.permission),
    rolePermission: createDelegate(),
    session: createDelegate(),
    securityPolicy: createDelegate(),
    sequence: createDelegate(),
    configuration: createDelegate(overrides.configuration),
    approvalWorkflow: createDelegate(),
    approvalRequest: createDelegate(),
    auditLog: createDelegate(),
    globalVariable: createDelegate(overrides.globalVariable),
    localizationOverride: createDelegate(),
    systemMessage: createDelegate(),
    printTemplate: createDelegate(),
    notificationRule: createDelegate(),
    batchIoJob: createDelegate(),
    systemLog: createDelegate(),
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

test('PrismaCoreRepository propagates failed navigation writes without creating phantom records', async () => {
  const databaseError = new Error('navigation database unavailable');
  const original = createInitialCoreSnapshot().navigation[0];
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      navigationItem: {
        findFirst: async () => ({
          id: original.id,
          code: original.code,
          groupKey: original.groupKey,
          labelEn: original.labelEn,
          labelAr: original.labelAr,
          sortOrder: original.sortOrder,
          isActive: original.isActive,
          icon: original.iconName,
          route: original.route,
          requiredPermission: original.requiredPermission,
        }),
        update: async () => {
          throw databaseError;
        },
      },
    })
  );

  await assert.rejects(
    repository.updateNavigationItem(original.id, { labelEn: 'not persisted' }),
    (error) => error === databaseError
  );
  const snapshot = await repository.getSnapshot();

  assert.equal(snapshot.navigation.some((item) => item.id === original.id), false);
});

test('PrismaCoreRepository does not return seeded demo records when production tables are empty', async () => {
  const repository = new PrismaCoreRepository(createPrismaClient());
  const snapshot = await repository.getSnapshot();

  assert.deepEqual(snapshot.navigation, []);
  assert.deepEqual(snapshot.actions, []);
  assert.deepEqual(snapshot.users, []);
  assert.deepEqual(snapshot.groups, []);
  assert.deepEqual(snapshot.roleGrants, []);
  assert.deepEqual(snapshot.sequences, []);
  assert.deepEqual(snapshot.configs, []);
  assert.deepEqual(snapshot.variables, []);
  assert.deepEqual(snapshot.workflows, []);
  assert.deepEqual(snapshot.approvalRequests, []);
  assert.deepEqual(snapshot.sessions, []);
  assert.deepEqual(snapshot.auditDiffs, []);
});

test('PrismaCoreRepository explicitly rejects user writes until identity provisioning owns them', async () => {
  const repository = new PrismaCoreRepository(createPrismaClient());
  const user = createInitialCoreSnapshot().users[0];

  await assert.rejects(
    repository.upsertUser(user),
    (error) => error instanceof CorePersistenceUnsupportedError
  );
});

test('PrismaCoreRepository fails closed when no organization scope exists', async () => {
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      organization: { findFirst: async () => null },
    })
  );
  const entry = createInitialCoreSnapshot().configs[0];

  await assert.rejects(repository.upsertConfig(entry), /initialized organization record/);
});

test('PrismaCoreRepository persists and returns granular role action grants', async () => {
  let roleReads = 0;
  const repository = new PrismaCoreRepository(
    createPrismaClient({
      role: {
        findFirst: async () => {
          roleReads += 1;
          if (roleReads === 1) return { id: 'role-teacher' };
          return {
            id: 'role-teacher',
            code: 'teacher',
            nameEn: 'Teacher',
            nameAr: 'معلم',
            permissions: [{ permission: { code: 'students.view', module: 'students' } }],
          };
        },
      },
      permission: { findFirst: async () => ({ id: 'permission-students-view' }) },
    })
  );

  const grant = await repository.updateRoleActionGrant('teacher', 'students', 'view', true);

  assert.equal(grant?.role, 'teacher');
  assert.deepEqual(grant?.permissions.students, ['view']);
});

test('PrismaCoreRepository fails fast when a required Prisma delegate is missing', () => {
  const incompleteClient = {
    organization: createDelegate(),
  } as unknown as PrismaCoreClient;

  assert.throws(
    () => new PrismaCoreRepository(incompleteClient),
    /PrismaCoreRepository requires Prisma delegate: erpModule/
  );
});
