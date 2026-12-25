import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDocumentTenantScope } from './document-tenant-scope';

test('document deletion scope binds the document to the active tenant', () => {
  assert.deepEqual(buildDocumentTenantScope('document-from-tenant-b', 'tenant-a'), {
    id: 'document-from-tenant-b',
    organization: { tenantId: 'tenant-a' },
  });
});
