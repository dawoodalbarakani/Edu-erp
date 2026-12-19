import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { BranchScopeGuard, type VerifiedRequestUser } from './auth.guards';

function runGuard(user: Partial<VerifiedRequestUser>, branch?: string) {
  const guard = new BranchScopeGuard();
  const request: { user: VerifiedRequestUser; headers: Record<string, string>; query: Record<string, string>; activeBranchId?: string } = {
    user: {
      sub: 'user-1',
      email: 'user@example.test',
      role: 'teacher',
      permissions: [],
      branchIds: [],
      ...user,
    } as VerifiedRequestUser,
    headers: branch ? { 'x-branch-id': branch } : {},
    query: {},
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
  return { allowed: guard.canActivate(context), request };
}

test('branch scope rejects users without an assigned branch instead of treating them as global', () => {
  assert.throws(() => runGuard({ branchIds: [] }), ForbiddenException);
});

test('branch scope selects a single assigned branch by default', () => {
  const result = runGuard({ branchIds: ['branch-a'] });
  assert.equal(result.request.activeBranchId, 'branch-a');
});

test('branch scope permits only assigned branches for multi-branch users', () => {
  const result = runGuard({ branchIds: ['branch-a', 'branch-b'] }, 'branch-b');
  assert.equal(result.request.activeBranchId, 'branch-b');
  assert.throws(() => runGuard({ branchIds: ['branch-a', 'branch-b'] }, 'branch-c'), ForbiddenException);
});

test('super admins remain restricted to their tenant membership branches', () => {
  const result = runGuard({ role: 'super_admin', branchIds: ['branch-a'] }, 'branch-a');
  assert.equal(result.request.activeBranchId, 'branch-a');
  assert.throws(() => runGuard({ role: 'super_admin', branchIds: ['branch-a'] }, 'branch-b'), ForbiddenException);
});
