import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertTenantMembership,
  resolveBranchScope,
  TenantAccessError,
  type TenantDef,
  type TenantMembership,
} from './index';

const tenant: TenantDef = {
  id: 'tenant-a',
  slug: 'school-a',
  nameEn: 'School A',
  nameAr: 'المدرسة أ',
  isolationMode: 'shared_rls',
  plan: 'starter',
  status: 'active',
  defaultLanguage: 'ar',
  defaultCurrency: 'SAR',
  createdAt: '2026-01-01T00:00:00.000Z',
};
const membership: TenantMembership = {
  id: 'membership-a',
  tenantId: 'tenant-a',
  userId: 'user-a',
  roleCodes: ['teacher'],
  groupCodes: [],
  branchIds: ['branch-a'],
  defaultBranchId: 'branch-a',
  isDefaultTenant: true,
  status: 'active',
};

test('accepts an active membership in the selected active tenant', () => {
  assert.equal(assertTenantMembership(tenant, membership), membership);
});

test('rejects cross-tenant, suspended, and missing memberships', () => {
  assert.throws(() => assertTenantMembership(tenant, { ...membership, tenantId: 'tenant-b' }), TenantAccessError);
  assert.throws(() => assertTenantMembership(tenant, { ...membership, status: 'suspended' }), TenantAccessError);
  assert.throws(() => assertTenantMembership(tenant, undefined), TenantAccessError);
  assert.throws(() => assertTenantMembership({ ...tenant, status: 'suspended' }, membership), TenantAccessError);
});

test('rejects accounts without branch assignments', () => {
  assert.throws(() => resolveBranchScope({ isSuperAdmin: false, branchIds: [] }), TenantAccessError);
});

test('defaults a single-branch member to their assigned branch', () => {
  assert.equal(resolveBranchScope({ isSuperAdmin: false, branchIds: ['branch-a'] }), 'branch-a');
});

test('rejects a branch outside the member scope and permits an assigned branch', () => {
  assert.equal(resolveBranchScope({ isSuperAdmin: false, branchIds: ['branch-a', 'branch-b'] }, 'branch-b'), 'branch-b');
  assert.throws(() => resolveBranchScope({ isSuperAdmin: false, branchIds: ['branch-a'] }, 'branch-b'), TenantAccessError);
});

test('super admins remain restricted to their tenant branch membership', () => {
  assert.equal(resolveBranchScope({ isSuperAdmin: true, branchIds: ['branch-a'] }, 'branch-a'), 'branch-a');
  assert.throws(() => resolveBranchScope({ isSuperAdmin: true, branchIds: ['branch-a'] }, 'branch-b'), TenantAccessError);
});
