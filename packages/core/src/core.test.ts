import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceApprovalRequest,
  allocateNextSequence,
  buildVariablesMap,
  canPerformModuleAction,
  computeJsonDiff,
  CoreUseCases,
  formatSequencePreview,
  InMemoryCoreRepository,
  interpolateTemplateVars,
  mergeCoreNavigation,
  parseAndValidateCsvImport,
  resolveEffectivePermissions,
  sanitizeBatchExportCell,
} from './index';
import { createInitialCoreSnapshot } from './domain/seed-core';

test('sequence mask formatting and atomic yearly/monthly allocation', () => {
  const snap = createInitialCoreSnapshot();
  const invRule = snap.sequences.find((s) => s.key === 'invoice_no')!;
  const decDate = new Date('2026-12-19T08:00:00Z');
  assert.equal(formatSequencePreview(invRule, 'RYD', decDate), 'INV-202612-0419');

  const janDate = new Date('2027-01-02T08:00:00Z');
  const allocated = allocateNextSequence(invRule, 'RYD', janDate);
  assert.equal(allocated.formatted, 'INV-202701-0001');
  assert.equal(allocated.nextRule.currentValue, 1);
  assert.equal(allocated.nextRule.lastResetKey, '2027-01');
});

test('global variable branch overrides and template interpolation resolve accurately', () => {
  const snap = createInitialCoreSnapshot();
  const rydVars = buildVariablesMap(snap.variables, 'br-riyadh');
  const jedVars = buildVariablesMap(snap.variables, 'br-jeddah');

  assert.equal(
    interpolateTemplateVars('Welcome to {{org.name}} ({{academic.year}})', rydVars),
    'Welcome to Manara Education Group (2026-2027)'
  );
  assert.equal(
    interpolateTemplateVars('Welcome to {{org.name}}', jedVars),
    'Welcome to Manara International — Jeddah'
  );
});

test('effective action RBAC combines role and group grants and enforces disabled modules', () => {
  const snap = createInitialCoreSnapshot();
  const perms = resolveEffectivePermissions({
    role: 'teacher',
    userGroupIds: ['grp-counsel'],
    roleGrants: snap.roleGrants,
    groups: snap.groups,
    modules: snap.modules,
  });

  assert.equal(canPerformModuleAction(perms, 'students', 'update'), true);
  assert.equal(canPerformModuleAction(perms, 'students', 'delete'), false);

  const disabledModules = snap.modules.map((m) => (m.code === 'students' ? { ...m, isActive: false } : m));
  const gatedPerms = resolveEffectivePermissions({
    role: 'branch_admin',
    userGroupIds: ['grp-reg'],
    roleGrants: snap.roleGrants,
    groups: snap.groups,
    modules: disabledModules,
  });
  assert.equal(canPerformModuleAction(gatedPerms, 'students', 'view'), false);
});

test('multi-step approval state machine advances stages and finalizes approval or rejection', () => {
  const snap = createInitialCoreSnapshot();
  const req = snap.approvalRequests.find((r) => r.id === 'apr-001')!;
  const wf = snap.workflows.find((w) => w.id === req.workflowId)!;

  const afterStage1 = advanceApprovalRequest(req, wf, {
    name: 'Khalid Al-Shehri',
    role: 'accountant',
    decision: 'approved',
    comment: 'Within Q4 robotics budget.',
  });
  assert.equal(afterStage1.status, 'pending');
  assert.equal(afterStage1.currentStage, 2);
  assert.equal(afterStage1.history.length, 1);

  const afterStage2 = advanceApprovalRequest(afterStage1, wf, {
    name: 'Dr. Tariq Al-Mansoor',
    role: 'super_admin',
    decision: 'approved',
    comment: 'Final release granted.',
  });
  assert.equal(afterStage2.status, 'approved');
  assert.equal(afterStage2.history.length, 2);

  const rejected = advanceApprovalRequest(req, wf, {
    name: 'Khalid Al-Shehri',
    role: 'accountant',
    decision: 'rejected',
    comment: 'Missing vendor tax certificate.',
  });
  assert.equal(rejected.status, 'rejected');
});

test('JSON diffing and CSV dry-run import validation catch duplicates, missing fields, and formulas', () => {
  const diffs = computeJsonDiff(
    { status: 'pending', amount: 1000, legacyFlag: true },
    { status: 'approved', amount: 1250, approvedBy: 'Director' }
  );
  assert.equal(diffs.length, 4);
  assert.equal(diffs.find((d) => d.field === 'amount')?.kind, 'changed');
  assert.equal(diffs.find((d) => d.field === 'approvedBy')?.kind, 'added');
  assert.equal(diffs.find((d) => d.field === 'legacyFlag')?.kind, 'removed');

  const csv = [
    'studentNo,nameEn,branchId',
    'MNR-26-2001,Zaid Al-Mansoor,br-riyadh',
    'MNR-26-2001,Duplicate Student,br-riyadh',
    'MNR-26-2002,,br-jeddah',
  ].join('\n');

  const dryRun = parseAndValidateCsvImport({
    csvText: csv,
    requiredFields: ['studentNo', 'nameEn', 'branchId'],
    uniqueField: 'studentNo',
  });
  assert.equal(dryRun.totalRows, 3);
  assert.equal(dryRun.validRows.length, 1);
  assert.equal(dryRun.errors.length, 2);
  assert.equal(sanitizeBatchExportCell('=CMD|calc'), '"\'=CMD|calc"');
});

test('CoreUseCases orchestrates module lock protection, RBAC updates, sequence allocation, and workflow decisions', async () => {
  const repo = new InMemoryCoreRepository();
  const useCases = new CoreUseCases(repo);

  await assert.rejects(
    () => useCases.setModuleStatus('core', false, 'Admin', 'super_admin'),
    /cannot be disabled/
  );

  await useCases.setRoleActionPermission('teacher', 'students', 'export', true, 'Admin', 'super_admin');
  const allocated = await useCases.allocateSequence('student_no', 'JED');
  assert.match(allocated.formatted, /^MNR-\d{2}-\d{4}$/);

  const decided = await useCases.decideApproval('apr-004', {
    name: 'Noura Al-Qahtani',
    role: 'branch_admin',
    decision: 'approved',
    comment: 'Confirmed seat availability.',
  });
  assert.equal(decided.status, 'approved');

  const snap = await useCases.getKernelSnapshot();
  assert.ok(snap.auditDiffs.some((a) => a.action === 'UPDATE_RBAC_ACTION'));
  assert.ok(snap.auditDiffs.some((a) => a.action === 'APPROVE_WORKFLOW_STEP'));
});

test('global config validation rejects malformed keys, bad types, and prototype pollution', async () => {
  const { validateConfigEntry, coerceConfigValue, resolveConfigEntry } = await import('./index');

  assert.equal(validateConfigEntry({ key: 'finance.vat_rate', labelEn: 'VAT', labelAr: 'الضريبة', valueType: 'number', value: '15' }).valid, true);
  assert.equal(validateConfigEntry({ key: 'finance.vat_rate', labelEn: 'VAT', labelAr: 'الضريبة', valueType: 'number', value: 'abc' }).valid, false);
  assert.equal(validateConfigEntry({ key: 'ui.dark_default', labelEn: 'Dark', labelAr: 'داكن', valueType: 'boolean', value: 'maybe' }).valid, false);
  assert.equal(validateConfigEntry({ key: 'general.days', labelEn: 'Days', labelAr: 'الأيام', valueType: 'json', value: '["sun","mon"]' }).valid, true);
  assert.equal(validateConfigEntry({ key: 'general.days', labelEn: 'Days', labelAr: 'الأيام', valueType: 'json', value: '{bad json' }).valid, false);
  assert.equal(validateConfigEntry({ key: '__proto__.pollute', labelEn: 'Bad', labelAr: 'سيء', valueType: 'string', value: 'x' }).valid, false);
  assert.equal(validateConfigEntry({ key: 'BadKey', labelEn: 'Bad', labelAr: 'سيء', valueType: 'string', value: 'x' }).valid, false);

  const configs = [
    { id: 'c1', key: 'finance.grace_days', category: 'finance' as const, labelEn: 'Grace', labelAr: 'مهلة', valueType: 'number' as const, value: '14', branchId: 'all', updatedAt: '2026-12-01' },
    { id: 'c2', key: 'finance.grace_days', category: 'finance' as const, labelEn: 'Grace', labelAr: 'مهلة', valueType: 'number' as const, value: '21', branchId: 'br-jeddah', updatedAt: '2026-12-01' },
  ];
  assert.equal(coerceConfigValue(resolveConfigEntry(configs, 'finance.grace_days', 'br-riyadh')), 14);
  assert.equal(coerceConfigValue(resolveConfigEntry(configs, 'finance.grace_days', 'br-jeddah')), 21);
});

test('global variable validation, secret masking, and template interpolation diagnostics', async () => {
  const { validateGlobalVariableEntry, analyzeTemplateInterpolation, maskSecretValue, REDACTED_SECRET_MARKER } = await import('./index');

  assert.equal(validateGlobalVariableEntry({ key: 'org.motto', labelEn: 'Motto', labelAr: 'الشعار', value: 'Learn {{org.motto}}', branchOverride: {}, descriptionEn: '', descriptionAr: '' }).valid, false);
  assert.equal(validateGlobalVariableEntry({ key: 'org.motto', labelEn: 'Motto', labelAr: 'الشعار', value: 'Excellence', branchOverride: { 'br-jeddah': 'Global {{org.motto}}' }, descriptionEn: '', descriptionAr: '' }).valid, false);
  assert.equal(validateGlobalVariableEntry({ key: 'org.motto', labelEn: 'Motto', labelAr: 'الشعار', value: 'Excellence', branchOverride: { 'br-jeddah': 'Future Leaders' }, descriptionEn: '', descriptionAr: '' }).valid, true);

  assert.equal(maskSecretValue('demo-value-9876', true), '••••••••9876');
  assert.equal(maskSecretValue(REDACTED_SECRET_MARKER, true), '••••••••');
  assert.equal(maskSecretValue('public-val', false), 'public-val');

  const snap = createInitialCoreSnapshot();
  const varsMap = buildVariablesMap(snap.variables, 'br-jeddah', { maskSecrets: true });
  const report = analyzeTemplateInterpolation('{{org.name}} · {{missing.token}}', varsMap);
  assert.deepEqual(report.usedKeys, ['org.name', 'missing.token']);
  assert.deepEqual(report.resolvedKeys, ['org.name']);
  assert.deepEqual(report.unresolvedKeys, ['missing.token']);
  assert.equal(report.output, 'Manara International — Jeddah · {{missing.token}}');
});

test('CoreUseCases enforces config protection, masks secrets in audit/export, and imports validated bundles', async () => {
  const { REDACTED_SECRET_MARKER, validateSettingsBundle } = await import('./index');
  const repo = new InMemoryCoreRepository();
  const useCases = new CoreUseCases(repo);

  // Protected system config cannot be deleted
  await assert.rejects(
    () => useCases.deleteConfig('academic.current_year', 'Admin', 'super_admin'),
    /protected and cannot be deleted/
  );

  // Save & delete custom config
  await useCases.saveConfig(
    {
      id: 'cfg-custom',
      key: 'general.banner_text',
      category: 'general',
      labelEn: 'Banner Text',
      labelAr: 'نص الشريط',
      valueType: 'string',
      value: 'Welcome Back',
      branchId: 'all',
      updatedAt: '2026-12-20',
    },
    'Admin',
    'super_admin'
  );
  assert.equal(await useCases.deleteConfig('general.banner_text', 'Admin', 'super_admin'), true);

  // Save secret variable and verify audit log + export bundle redact it
  await useCases.saveVariable(
    {
      id: 'var-sec',
      key: 'comms.gateway_token',
      category: 'security',
      labelEn: 'Gateway Token',
      labelAr: 'رمز البوابة',
      value: 'sample-token-value-1234',
      branchOverride: { 'br-jeddah': 'jeddah-sample-5678' },
      isSecret: true,
      descriptionEn: 'Sensitive test variable',
      descriptionAr: 'متغير اختباري سري',
    },
    'Admin',
    'super_admin'
  );

  const bundle = await useCases.exportSettingsBundle();
  const exportedSec = bundle.variables.find((v) => v.key === 'comms.gateway_token')!;
  assert.equal(exportedSec.value, REDACTED_SECRET_MARKER);
  assert.equal(exportedSec.branchOverride['br-jeddah'], REDACTED_SECRET_MARKER);

  const snapAfterSave = await useCases.getKernelSnapshot();
  const secAudit = snapAfterSave.auditDiffs.find((a) => a.entityId === 'comms.gateway_token')!;
  assert.equal(secAudit.afterJson.value, REDACTED_SECRET_MARKER);

  // Re-importing the redacted bundle preserves original stored secret values
  const importRes = await useCases.importSettingsBundle(bundle, 'Admin', 'super_admin');
  assert.ok(importRes.importedVariables >= 1);
  const snapAfterImport = await useCases.getKernelSnapshot();
  const restored = snapAfterImport.variables.find((v) => v.key === 'comms.gateway_token')!;
  assert.equal(restored.value, 'sample-token-value-1234');
  assert.equal(restored.branchOverride['br-jeddah'], 'jeddah-sample-5678');

  // Invalid bundle rejected
  assert.equal(validateSettingsBundle({ schemaVersion: 99 }).valid, false);
  assert.equal(await useCases.deleteVariable('comms.gateway_token', 'Admin', 'super_admin'), true);
});

test('mergeCoreNavigation replaces legacy Enterprise Suite entry with five separate module items while keeping customizations', () => {
  const snap = createInitialCoreSnapshot();
  const legacyExpansion = {
    id: 'nav-exp',
    code: 'expansion' as const,
    moduleCode: 'operations',
    groupKey: 'operations' as const,
    labelEn: 'Enterprise Suite',
    labelAr: 'الحلول المتقدمة',
    iconName: 'Globe',
    route: '/expansion',
    requiredPermission: 'operations.view',
    sortOrder: 155,
    isActive: true,
  };
  const stale = [
    ...snap.navigation
      .filter((item) => !item.code.startsWith('exp_'))
      .map((item) =>
        item.code === 'operations'
          ? { ...item, labelEn: 'Campus Ops', labelAr: 'عمليات الحرم', sortOrder: 142 }
          : item.code === 'hr'
            ? { ...item, isActive: false }
            : item
      ),
    legacyExpansion,
  ];

  const merged = mergeCoreNavigation(stale, snap.navigation);
  assert.equal(merged.find((item) => item.code === 'expansion'), undefined, 'legacy expansion entry should be replaced');

  const expectedCodes = ['exp_transport', 'exp_cover', 'exp_receipts', 'exp_curriculum', 'exp_connectors'];
  for (const code of expectedCodes) {
    const found = merged.find((item) => item.code === code);
    assert.ok(found, `${code} must be merged into stale navigation`);
    assert.equal(found?.groupKey, 'enterprise');
    assert.equal(found?.isActive, true);
  }

  const ops = merged.find((item) => item.code === 'operations');
  assert.equal(ops?.labelEn, 'Campus Ops');
  assert.equal(ops?.sortOrder, 142);

  const hr = merged.find((item) => item.code === 'hr');
  assert.equal(hr?.isActive, false);

  const opsIdx = merged.findIndex((item) => item.code === 'operations');
  const firstExpIdx = merged.findIndex((item) => item.code === 'exp_transport');
  const lastExpIdx = merged.findIndex((item) => item.code === 'exp_connectors');
  const idIdx = merged.findIndex((item) => item.code === 'core_identity');
  assert.ok(opsIdx < firstExpIdx && firstExpIdx < lastExpIdx && lastExpIdx < idIdx, 'merged nav must stay sorted by sortOrder');
});


