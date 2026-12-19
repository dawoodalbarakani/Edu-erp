import test from 'node:test';
import assert from 'node:assert/strict';
import { createModuleTestHarness } from '@momken/testing';
import { resolveModuleLoadOrder, type ErpModuleManifest } from '@momken/kernel';
import { buildRecordSecurityPrismaWhere } from '@momken/security';
import { UiDocumentRegistry, validateUiDocumentAgainstModel } from '@momken/ui-platform';
import { baseModuleManifest } from '@momken/module-base';
import { partyModuleManifest } from '@momken/module-party';
import { schoolModuleManifest, schoolStudentListUiDocument } from '@momken/module-school';
import { inventoryListUiDocument, inventoryModuleManifest } from '@momken/module-inventory';

const coreKernelManifest: ErpModuleManifest = {
  code: 'core.kernel',
  version: '1.0.0',
  nameEn: 'Core Kernel',
  nameAr: 'النواة',
  descriptionEn: 'Enterprise Core',
  descriptionAr: 'نواة المؤسسة',
  category: 'kernel',
  isCoreLocked: true,
  dependencies: [],
};

test('Multi-industry modules (base, party, school, inventory) install cleanly onto Momken Core with zero Core coupling', () => {
  const harness = createModuleTestHarness();
  const ordered = resolveModuleLoadOrder([
    inventoryModuleManifest,
    schoolModuleManifest,
    partyModuleManifest,
    baseModuleManifest,
    coreKernelManifest,
  ]);
  assert.equal(ordered[0].code, 'core.kernel');
  assert.equal(ordered[1].code, 'base');

  harness.installModules('ten-multi-1', ordered);
  const active = harness.kernel.getActiveModuleCodes('ten-multi-1');
  assert.equal(active.has('school'), true);
  assert.equal(active.has('inventory'), true);

  // Dynamic inventory record runs computed valuation expression without touching Core code
  const invRes = harness.metadata.insertDynamicRecord('ten-multi-1', 'inventory.item', {
    sku: 'SKU-LAPTOP-01',
    nameEn: 'Teacher Workstation',
    nameAr: 'جهاز عمل المعلم',
    qtyOnHand: 10,
    unitCost: 2450,
  });
  assert.equal(invRes.ok, true);
  if (invRes.ok) {
    assert.equal(invRes.value.data.valuation, 24500);
  }

  // School record rules compile safely to Prisma where filter
  const ctx = harness.createContext({ tenantId: 'ten-multi-1', branchIds: ['br-ryd', 'br-jed'] });
  const prismaWhere = buildRecordSecurityPrismaWhere({
    rules: schoolModuleManifest.recordRules ?? [],
    modelCode: 'school.student',
    operation: 'read',
    ctx,
    allowedFields: harness.metadata.getAllowedFieldSet('school.student'),
  });
  assert.deepEqual(prismaWhere, {
    AND: [{ tenantId: 'ten-multi-1' }, { branchId: { in: ['br-ryd', 'br-jed'] } }],
  });

  // UIDocuments validate cleanly against registered models
  const uiReg = new UiDocumentRegistry();
  assert.equal(
    validateUiDocumentAgainstModel(schoolStudentListUiDocument, harness.metadata.getModel('school.student')).valid,
    true
  );
  assert.equal(
    validateUiDocumentAgainstModel(inventoryListUiDocument, harness.metadata.getModel('inventory.item')).valid,
    true
  );
  uiReg.saveDraft(
    { ...inventoryListUiDocument, tenantId: 'ten-multi-1' },
    harness.metadata.getModel('inventory.item')
  );
  const published = uiReg.publishVersion('ten-multi-1', 'inventory.item.list', 1);
  assert.equal(published.status, 'published');
});
