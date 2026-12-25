import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStudentBranchScope } from './student-tenant-scope';

test('student transfer lookup is restricted to assigned branches', () => {
  assert.deepEqual(buildStudentBranchScope('student-b', ['branch-a', 'branch-c']), {
    id: 'student-b',
    branchId: { in: ['branch-a', 'branch-c'] },
  });
});

test('active branch narrows student transfer lookup', () => {
  assert.deepEqual(buildStudentBranchScope('student-a', ['branch-a', 'branch-b'], 'branch-a'), {
    id: 'student-a',
    branchId: 'branch-a',
  });
});
