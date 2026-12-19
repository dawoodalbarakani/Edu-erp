import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { BranchScopeGuard, JwtAuthGuard, type VerifiedRequestUser } from './auth.guards';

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

function makeJwtGuard(payload: Partial<VerifiedRequestUser>, membership: unknown) {
  const jwtService = { verifyAsync: async () => payload };
  const prisma = { tenantMembership: { findUnique: async () => membership } };
  const request: { headers: Record<string, string>; user?: VerifiedRequestUser } = {
    headers: { authorization: 'Bearer signed-token' },
  };
  const context = { switchToHttp: () => ({ getRequest: () => request }) } as never;
  const guard = new JwtAuthGuard(jwtService as never, prisma as never);
  return { guard, context, request };
}

const validPayload: VerifiedRequestUser = {
  sub: 'user-1',
  tenantId: 'tenant-a',
  tenantCode: 'SCHOOL-A',
  email: 'user@example.test',
  displayName: 'Test User',
  role: 'teacher',
  permissions: ['students.read'],
  branchIds: ['stale-branch-from-token'],
};
const activeMembership = {
  status: 'active',
  roleCodes: ['teacher'],
  branchIds: ['branch-a', 'branch-b'],
  tenant: { status: 'active' },
  user: { isActive: true },
};

test('JWT guard binds tenant and branch claims to the current active membership', async () => {
  const { guard, context, request } = makeJwtGuard(validPayload, activeMembership);
  assert.equal(await guard.canActivate(context), true);
  assert.equal(request.user?.tenantId, 'tenant-a');
  assert.deepEqual(request.user?.branchIds, ['branch-a', 'branch-b']);
});

test('JWT guard rejects missing or revoked tenant memberships', async () => {
  for (const membership of [
    null,
    { ...activeMembership, status: 'suspended' },
    { ...activeMembership, tenant: { status: 'suspended' } },
    { ...activeMembership, user: { isActive: false } },
    { ...activeMembership, roleCodes: ['student'] },
  ]) {
    const { guard, context } = makeJwtGuard(validPayload, membership);
    await assert.rejects(() => guard.canActivate(context), UnauthorizedException);
  }
});

test('JWT guard rejects tokens without a signed tenant identity', async () => {
  const { guard, context } = makeJwtGuard({ ...validPayload, tenantId: '' }, activeMembership);
  await assert.rejects(() => guard.canActivate(context), UnauthorizedException);
});
