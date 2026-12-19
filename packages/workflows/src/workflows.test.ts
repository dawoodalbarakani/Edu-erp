import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceGenericApproval,
  createOutboxEvent,
  executeStateTransition,
  markOutboxAttemptFailed,
  startApprovalInstance,
  WorkflowError,
  type GenericApprovalWorkflowDef,
  type ModelStateMachineDef,
} from './index';

test('Generic state machine validates allowed transitions, permissions, and AST guards', () => {
  const machine: ModelStateMachineDef = {
    id: 'sm-po',
    modelCode: 'procurement.order',
    stateField: 'status',
    initialState: 'draft',
    transitions: [
      {
        code: 'submit',
        labelEn: 'Submit',
        labelAr: 'إرسال',
        allowedFrom: ['draft'],
        toState: 'submitted',
        guardExpr: 'record.totalAmount > 0',
        emitsEvent: 'procurement.order.submitted',
      },
      {
        code: 'approve',
        labelEn: 'Approve',
        labelAr: 'اعتماد',
        allowedFrom: ['submitted'],
        toState: 'approved',
        requiredPermission: 'procurement.approve',
      },
    ],
  };

  assert.throws(
    () =>
      executeStateTransition({
        machine,
        record: { status: 'draft', totalAmount: 0 },
        transitionCode: 'submit',
        actorPermissions: new Set(),
      }),
    WorkflowError
  );

  const res = executeStateTransition({
    machine,
    record: { status: 'draft', totalAmount: 1500 },
    transitionCode: 'submit',
    actorPermissions: new Set(),
  });
  assert.equal(res.nextState, 'submitted');
  assert.equal(res.emittedEvent, 'procurement.order.submitted');
});

test('Multi-stage approval skips conditional stages below threshold and enforces approver roles', () => {
  const wf: GenericApprovalWorkflowDef = {
    id: 'wf-1',
    tenantId: 'ten-1',
    code: 'PO_APPROVAL',
    nameEn: 'PO Approval',
    nameAr: 'اعتماد أمر شراء',
    modelCode: 'procurement.order',
    isActive: true,
    stages: [
      { order: 1, nameEn: 'Manager', nameAr: 'المدير', approverRole: 'branch_admin', slaHours: 24 },
      { order: 2, nameEn: 'CFO', nameAr: 'المدير المالي', approverRole: 'cfo', conditionExpr: 'record.amount >= 10000', slaHours: 48 },
    ],
  };

  const smallReq = startApprovalInstance({
    id: 'apr-1',
    tenantId: 'ten-1',
    requestNo: 'APR-001',
    workflow: wf,
    recordId: 'po-1',
    titleEn: 'Stationery PO',
    titleAr: 'أمر شراء قرطاسية',
    requesterName: 'Ali',
    branchId: 'br-1',
    recordSnapshot: { amount: 2500 },
  });
  assert.deepEqual(smallReq.activeStageOrders, [1]);

  const approved = advanceGenericApproval(smallReq, wf, {
    userId: 'u1',
    name: 'Manager',
    role: 'branch_admin',
    decision: 'approved',
    comment: 'Approved',
  });
  assert.equal(approved.status, 'approved');

  const largeReq = startApprovalInstance({
    id: 'apr-2',
    tenantId: 'ten-1',
    requestNo: 'APR-002',
    workflow: wf,
    recordId: 'po-2',
    titleEn: 'Lab Buildout',
    titleAr: 'تجهيز معمل',
    requesterName: 'Ali',
    branchId: 'br-1',
    recordSnapshot: { amount: 25000 },
  });
  assert.deepEqual(largeReq.activeStageOrders, [1, 2]);
  const step1 = advanceGenericApproval(largeReq, wf, {
    userId: 'u1',
    name: 'Manager',
    role: 'branch_admin',
    decision: 'approved',
    comment: 'OK',
  });
  assert.equal(step1.status, 'pending');
  assert.equal(step1.currentStage, 2);
});

test('Outbox event transitions to dead_letter after maxAttempts', () => {
  let ev = createOutboxEvent({
    id: 'out-1',
    tenantId: 'ten-1',
    eventType: 'invoice.issued',
    aggregateModel: 'finance.invoice',
    aggregateId: 'inv-1',
    payload: { total: 500 },
    maxAttempts: 2,
  });
  ev = markOutboxAttemptFailed(ev, 'SMTP timeout');
  assert.equal(ev.status, 'failed');
  ev = markOutboxAttemptFailed(ev, 'SMTP timeout');
  assert.equal(ev.status, 'dead_letter');
});
