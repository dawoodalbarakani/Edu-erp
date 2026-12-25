import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActiveTenantUsersScope,
  buildAnnouncementTenantScope,
  buildTenantBranchRelationScope,
  buildTenantTeacherScope,
} from './expansion-tenant-scope';

const tenantId = 'tenant-a';

test('branch relation scope binds records to the tenant and permitted branches', () => {
  assert.deepEqual(buildTenantBranchRelationScope(tenantId, ['branch-a', 'branch-b']), {
    organization: { tenantId },
    id: { in: ['branch-a', 'branch-b'] },
  });
  assert.deepEqual(buildTenantBranchRelationScope(tenantId, ['branch-a', 'branch-b'], 'branch-a'), {
    organization: { tenantId },
    id: 'branch-a',
  });
  assert.deepEqual(buildTenantBranchRelationScope(tenantId, [], undefined, true), {
    organization: { tenantId },
  });
});

test('announcement reach includes only tenant branches plus intentionally global announcements', () => {
  assert.deepEqual(buildAnnouncementTenantScope(tenantId, ['branch-a']), {
    OR: [
      { branchId: null },
      { branch: { organization: { tenantId }, id: { in: ['branch-a'] } } },
    ],
  });
});

test('announcement audience includes only active members of the current tenant', () => {
  assert.deepEqual(buildActiveTenantUsersScope(tenantId), {
    isActive: true,
    tenantMemberships: { some: { tenantId, status: 'active' } },
  });
});

test('teacher queries require the employee branch to belong to the current tenant', () => {
  assert.deepEqual(buildTenantTeacherScope(tenantId), {
    employee: { branch: { organization: { tenantId } } },
  });
});
