import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdmissionBranchScope } from './admission-tenant-scope';

test('admission lookup is restricted to branches assigned to the authenticated tenant', () => {
  assert.deepEqual(buildAdmissionBranchScope('admission-b', ['branch-a', 'branch-c']), {
    id: 'admission-b',
    branchId: { in: ['branch-a', 'branch-c'] },
  });
});

test('active branch further narrows admission lookup', () => {
  assert.deepEqual(buildAdmissionBranchScope('admission-a', ['branch-a', 'branch-b'], 'branch-a'), {
    id: 'admission-a',
    branchId: 'branch-a',
  });
});
