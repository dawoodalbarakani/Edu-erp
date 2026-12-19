import test from 'node:test';
import assert from 'node:assert/strict';
import type { AuthenticatedContext } from '@momken/identity';
import {
  assertWritableFields,
  AuthorizationError,
  buildRecordSecurityPrismaWhere,
  evaluateRecordAccessInMemory,
  hasModuleAction,
  projectReadableFields,
  resolveEffectiveModulePermissions,
  type IrFieldRule,
  type IrRecordRule,
} from './index';

const teacherCtx: AuthenticatedContext = {
  userId: 'usr-teacher-1',
  email: 'teacher@tenant1.com',
  tenantId: 'ten-1',
  roleCodes: ['teacher'],
  groupCodes: ['academics_staff'],
  branchIds: ['br-1'],
  activeBranchId: 'br-1',
  isSuperAdmin: false,
};

test('RBAC resolves union of role and group permissions gated by active modules', () => {
  const effective = resolveEffectiveModulePermissions({
    isSuperAdmin: false,
    roleCodes: ['teacher'],
    groupCodes: ['academics_staff'],
    roleGrants: [
      {
        roleCode: 'teacher',
        labelEn: 'Teacher',
        labelAr: 'معلم',
        permissions: { academics: ['view'], billing: ['view'] },
      },
    ],
    groupGrants: [
      {
        code: 'academics_staff',
        nameEn: 'Academics',
        nameAr: 'الشؤون الأكاديمية',
        branchScope: ['br-1'],
        permissions: { academics: ['update', 'export'] },
      },
    ],
    activeModuleCodes: new Set(['academics']), // billing disabled
  });

  assert.equal(hasModuleAction(effective, 'academics', 'view'), true);
  assert.equal(hasModuleAction(effective, 'academics', 'export'), true);
  assert.equal(hasModuleAction(effective, 'billing', 'view'), false);
});

test('Record rules enforce tenant isolation, global branch rules, and Prisma compilation', () => {
  const allowed = new Set(['tenantId', 'branchId', 'ownerUserId', 'status']);
  const rules: IrRecordRule[] = [
    {
      id: 'rr-branch',
      modelCode: 'school.student',
      name: 'Branch isolation',
      operation: 'read',
      isGlobal: true,
      roleCodes: [],
      groupCodes: [],
      domain: ['branchId', 'in', '{{branchIds}}'],
      isActive: true,
    },
    {
      id: 'rr-owner',
      modelCode: 'school.student',
      name: 'Own records only',
      operation: 'read',
      isGlobal: false,
      roleCodes: ['teacher'],
      groupCodes: [],
      domain: ['ownerUserId', '=', '{{userId}}'],
      isActive: true,
    },
  ];

  assert.equal(
    evaluateRecordAccessInMemory({
      rules,
      modelCode: 'school.student',
      operation: 'read',
      record: { tenantId: 'ten-1', branchId: 'br-1', ownerUserId: 'usr-teacher-1' },
      ctx: teacherCtx,
      allowedFields: allowed,
    }),
    true
  );

  // Cross-tenant denied even if matching fields
  assert.equal(
    evaluateRecordAccessInMemory({
      rules,
      modelCode: 'school.student',
      operation: 'read',
      record: { tenantId: 'ten-2', branchId: 'br-1', ownerUserId: 'usr-teacher-1' },
      ctx: teacherCtx,
      allowedFields: allowed,
    }),
    false
  );

  // Wrong owner denied
  assert.equal(
    evaluateRecordAccessInMemory({
      rules,
      modelCode: 'school.student',
      operation: 'read',
      record: { tenantId: 'ten-1', branchId: 'br-1', ownerUserId: 'usr-other' },
      ctx: teacherCtx,
      allowedFields: allowed,
    }),
    false
  );

  const prismaWhere = buildRecordSecurityPrismaWhere({
    rules,
    modelCode: 'school.student',
    operation: 'read',
    ctx: teacherCtx,
    allowedFields: allowed,
  });
  assert.deepEqual(prismaWhere, {
    AND: [
      { tenantId: 'ten-1' },
      { branchId: { in: ['br-1'] } },
      { OR: [{ ownerUserId: 'usr-teacher-1' }] },
    ],
  });
});

test('Field-level ACL strips unreadable fields and rejects unauthorized writes', () => {
  const fieldRules: IrFieldRule[] = [
    {
      id: 'fr-1',
      modelCode: 'hr.employee',
      fieldName: 'nationalId',
      roleCodes: ['teacher'],
      groupCodes: [],
      canRead: false,
      canWrite: false,
    },
    {
      id: 'fr-2',
      modelCode: 'hr.employee',
      fieldName: 'salaryAmount',
      roleCodes: ['teacher'],
      groupCodes: [],
      canRead: true,
      canWrite: false,
    },
  ];

  const projected = projectReadableFields(
    { id: 'emp-1', fullName: 'Nadia', nationalId: '1092837465', salaryAmount: 12000 },
    'hr.employee',
    fieldRules,
    teacherCtx
  );
  assert.equal('nationalId' in projected, false);
  assert.equal(projected.salaryAmount, 12000);

  assert.throws(
    () => assertWritableFields({ salaryAmount: 18000 }, 'hr.employee', fieldRules, teacherCtx),
    AuthorizationError
  );
});
