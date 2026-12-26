import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDynamicRecordTenantScope } from './dynamic-record-tenant-scope';

test('dynamic record database query always pins tenant and model', () => {
  assert.deepEqual(buildDynamicRecordTenantScope('tenant-a', 'school.student', ['branch-a']), {
    tenantId: 'tenant-a',
    modelCode: 'school.student',
    branchId: { in: ['branch-a'] },
  });
});

test('active branch narrows dynamic record query', () => {
  assert.deepEqual(buildDynamicRecordTenantScope('tenant-a', 'school.student', ['branch-a', 'branch-b'], 'branch-b'), {
    tenantId: 'tenant-a',
    modelCode: 'school.student',
    branchId: 'branch-b',
  });
});

test('super admin can query all branches but remains tenant isolated', () => {
  assert.deepEqual(buildDynamicRecordTenantScope('tenant-a', 'school.student', [], undefined, true), {
    tenantId: 'tenant-a',
    modelCode: 'school.student',
  });
});
