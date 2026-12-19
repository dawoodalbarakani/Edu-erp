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
