import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGuardianTenantScope } from './admission-tenant-scope';

test('existing admission guardian lookup is constrained to the active tenant', () => {
  assert.deepEqual(
    buildGuardianTenantScope('guardian-from-tenant-b', 'tenant-a'),
    {
      where: { id: 'guardian-from-tenant-b', tenantId: 'tenant-a' },
      select: { id: true },
    },
  );
});
