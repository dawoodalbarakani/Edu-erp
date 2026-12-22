import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileDomainToPrismaWhere,
  evaluateDomainInMemory,
  evaluateSafeExpression,
  MetadataModelRegistry,
  MetadataSecurityError,
} from './index';

test('Domain AST evaluates in-memory predicates and compiles safe Prisma where clauses', () => {
  const allowed = new Set(['tenantId', 'branchId', 'amount', 'status', 'name']);
  const domain = {
    op: 'AND' as const,
    children: [
      ['tenantId', '=' as const, '{{tenantId}}'] as [string, '=', string],
      ['amount', '>=' as const, 500] as [string, '>=', number],
      {
        op: 'OR' as const,
        children: [
          ['status', '=' as const, 'approved'] as [string, '=', string],
          ['branchId', 'in' as const, '{{branchIds}}'] as [string, 'in', string],
        ],
      },
    ],
  };

  const ctx = { tenantId: 'ten-1', branchIds: ['br-1', 'br-2'] };
  assert.equal(
    evaluateDomainInMemory(domain, { tenantId: 'ten-1', branchId: 'br-2', amount: 600, status: 'draft' }, ctx, allowed),
    true
  );
  assert.equal(
    evaluateDomainInMemory(domain, { tenantId: 'ten-2', branchId: 'br-1', amount: 600, status: 'approved' }, ctx, allowed),
    false
  );

  const prismaWhere = compileDomainToPrismaWhere(domain, allowed, ctx);
  assert.deepEqual(prismaWhere, {
    AND: [
      { tenantId: 'ten-1' },
      { amount: { gte: 500 } },
      { OR: [{ status: 'approved' }, { branchId: { in: ['br-1', 'br-2'] } }] },
    ],
  });
});

test('Domain AST rejects unregistered fields and prototype pollution paths', () => {
  const allowed = new Set(['status']);
  assert.throws(
    () => compileDomainToPrismaWhere(['__proto__', '=', 'x'], allowed),
    MetadataSecurityError
  );
  assert.throws(
    () => compileDomainToPrismaWhere(['secretField', '=', 'x'], allowed),
    MetadataSecurityError
  );
  // Prototype properties like toString must not be exposed as own record fields
  const allowedWithProtoProp = new Set(['toString', 'branch.code']);
  assert.equal(
    evaluateDomainInMemory(['toString', 'not_null'], { status: 'ok' }, {}, allowedWithProtoProp),
    false
  );
  // Dotted fields compile into nested Prisma where objects
  assert.deepEqual(
    compileDomainToPrismaWhere(['branch.code', '=', 'RUH-HQ'], allowedWithProtoProp),
    { branch: { code: 'RUH-HQ' } }
  );
});

test('Safe expression engine evaluates math, logic, and helper functions while blocking code injection', () => {
  const scope = {
    record: { subtotal: 1000, discount: 150, status: 'approved' },
    user: { role: 'finance_lead' },
  };
  assert.equal(evaluateSafeExpression('round(record.subtotal - record.discount * 1.0, 2)', scope), 850);
  assert.equal(
    evaluateSafeExpression("record.status == 'approved' && user.role in ['admin', 'finance_lead']", scope),
    true
  );
  assert.equal(evaluateSafeExpression("concat('INV-', upper(record.status))", scope), 'INV-APPROVED');

  assert.throws(() => evaluateSafeExpression('process.exit(1)', scope), MetadataSecurityError);
  assert.throws(() => evaluateSafeExpression('record.constructor.name', scope), MetadataSecurityError);
  assert.throws(() => evaluateSafeExpression('eval("1+1")', scope), MetadataSecurityError);
});

test('MetadataModelRegistry validates dynamic records, custom fields, and computed expressions', () => {
  const registry = new MetadataModelRegistry();
  registry.registerModel({
    code: 'core.expense_claim',
    moduleCode: 'finance',
    labelEn: 'Expense Claim',
    labelAr: 'طلب مصروف',
    isDynamicOnly: true,
    supportsAudit: true,
    supportsAttachments: true,
    supportsWorkflow: true,
    supportsCustomFields: true,
    searchFields: ['title', 'status'],
    fields: [
      { name: 'title', labelEn: 'Title', labelAr: 'العنوان', fieldType: 'string', required: true },
      { name: 'quantity', labelEn: 'Quantity', labelAr: 'الكمية', fieldType: 'integer', required: true, min: 1 },
      { name: 'unitPrice', labelEn: 'Unit Price', labelAr: 'سعر الوحدة', fieldType: 'decimal', required: true, min: 0 },
      { name: 'total', labelEn: 'Total', labelAr: 'الإجمالي', fieldType: 'decimal', computedExpr: 'round(record.quantity * record.unitPrice, 2)' },
      { name: 'status', labelEn: 'Status', labelAr: 'الحالة', fieldType: 'string', defaultValue: 'draft' },
    ],
  });

  const added = registry.addCustomField('core.expense_claim', {
    name: 'costCenter',
    labelEn: 'Cost Center',
    labelAr: 'مركز التكلفة',
    fieldType: 'string',
  });
  assert.equal(added.ok, true);

  const inserted = registry.insertDynamicRecord('ten-1', 'core.expense_claim', {
    title: 'Lab Equipment',
    quantity: 3,
    unitPrice: 125.5,
    costCenter: 'CC-LAB',
  });
  assert.equal(inserted.ok, true);
  if (inserted.ok) {
    assert.equal(inserted.value.data.total, 376.5);
    assert.equal(inserted.value.data.status, 'draft');
    assert.equal(inserted.value.data.costCenter, 'CC-LAB');
  }

  const found = registry.queryDynamicRecords('ten-1', 'core.expense_claim', ['total', '>', 300]);
  assert.equal(found.length, 1);
});
