import { evaluateSafeExpression } from '@momken/metadata';

export interface StateTransitionDef {
  code: string;
  labelEn: string;
  labelAr: string;
  allowedFrom: string[];
  toState: string;
  requiredPermission?: string;
  guardExpr?: string;
  emitsEvent?: string;
}

export interface ModelStateMachineDef {
  id: string;
  modelCode: string;
  stateField: string;
  initialState: string;
  transitions: StateTransitionDef[];
}

export interface ApprovalStageDef {
  order: number;
  nameEn: string;
  nameAr: string;
  approverRole: string;
  approverGroupCode?: string;
  conditionExpr?: string;
  slaHours: number;
}

export interface GenericApprovalWorkflowDef {
  id: string;
  tenantId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  modelCode: string;
  isActive: boolean;
  stages: ApprovalStageDef[];
}

export interface ApprovalDecisionRecord {
  stageOrder: number;
  stageNameEn: string;
  stageNameAr: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  decision: 'approved' | 'rejected';
  comment: string;
  decidedAt: string;
}

export interface GenericApprovalInstance {
  id: string;
  tenantId: string;
  requestNo: string;
  workflowId: string;
  workflowCode: string;
  modelCode: string;
  recordId: string;
  titleEn: string;
  titleAr: string;
  requesterName: string;
  branchId: string;
  currentStage: number;
  activeStageOrders: number[];
  status: 'pending' | 'approved' | 'rejected' | 'recalled';
  recordSnapshot: Record<string, unknown>;
  history: ApprovalDecisionRecord[];
  createdAt: string;
}

export interface OutboxEventRecord {
  id: string;
  tenantId: string;
  eventType: string;
  aggregateModel: string;
  aggregateId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'dispatched' | 'failed' | 'dead_letter';
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  createdAt: string;
}

export class WorkflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkflowError';
  }
}

export function executeStateTransition(input: {
  machine: ModelStateMachineDef;
  record: Record<string, unknown>;
  transitionCode: string;
  actorPermissions: ReadonlySet<string>;
  isSuperAdmin?: boolean;
  context?: Record<string, unknown>;
}): { nextState: string; emittedEvent?: string } {
  const transition = input.machine.transitions.find((t) => t.code === input.transitionCode);
  if (!transition) {
    throw new WorkflowError(`Unknown transition "${input.transitionCode}" on "${input.machine.modelCode}".`);
  }

  const currentState = String(input.record[input.machine.stateField] ?? input.machine.initialState);
  if (!transition.allowedFrom.includes(currentState)) {
    throw new WorkflowError(
      `Transition "${transition.code}" is not allowed from state "${currentState}".`
    );
  }

  if (
    transition.requiredPermission &&
    !input.isSuperAdmin &&
    !input.actorPermissions.has(transition.requiredPermission)
  ) {
    throw new WorkflowError(`Missing permission "${transition.requiredPermission}" for transition "${transition.code}".`);
  }

  if (transition.guardExpr) {
    const passed = Boolean(
      evaluateSafeExpression(transition.guardExpr, {
        ...(input.context ?? {}),
        record: input.record,
      })
    );
    if (!passed) {
      throw new WorkflowError(`Guard condition failed for transition "${transition.code}".`);
    }
  }

  return {
    nextState: transition.toState,
    emittedEvent: transition.emitsEvent,
  };
}

export function resolveApplicableApprovalStages(
  workflow: GenericApprovalWorkflowDef,
  recordSnapshot: Record<string, unknown>
): ApprovalStageDef[] {
  return [...workflow.stages]
    .sort((a, b) => a.order - b.order)
    .filter((stage) => {
      if (!stage.conditionExpr) return true;
      return Boolean(evaluateSafeExpression(stage.conditionExpr, { record: recordSnapshot }));
    });
}

export function startApprovalInstance(input: {
  id: string;
  tenantId: string;
  requestNo: string;
  workflow: GenericApprovalWorkflowDef;
  recordId: string;
  titleEn: string;
  titleAr: string;
  requesterName: string;
  branchId: string;
  recordSnapshot: Record<string, unknown>;
  nowIso?: string;
}): GenericApprovalInstance {
  const stages = resolveApplicableApprovalStages(input.workflow, input.recordSnapshot);
  const activeStageOrders = stages.map((s) => s.order);
  return {
    id: input.id,
    tenantId: input.tenantId,
    requestNo: input.requestNo,
    workflowId: input.workflow.id,
    workflowCode: input.workflow.code,
    modelCode: input.workflow.modelCode,
    recordId: input.recordId,
    titleEn: input.titleEn,
    titleAr: input.titleAr,
    requesterName: input.requesterName,
    branchId: input.branchId,
    currentStage: activeStageOrders[0] ?? 1,
    activeStageOrders,
    status: activeStageOrders.length === 0 ? 'approved' : 'pending',
    recordSnapshot: input.recordSnapshot,
    history: [],
    createdAt: input.nowIso ?? new Date().toISOString(),
  };
}

export function advanceGenericApproval(
  instance: GenericApprovalInstance,
  workflow: GenericApprovalWorkflowDef,
  actor: {
    userId: string;
    name: string;
    role: string;
    decision: 'approved' | 'rejected';
    comment: string;
    isSuperAdmin?: boolean;
  },
  nowIso = new Date().toISOString()
): GenericApprovalInstance {
  if (instance.status !== 'pending') {
    throw new WorkflowError(`Approval request "${instance.requestNo}" is already "${instance.status}".`);
  }
  const stageDef = workflow.stages.find((s) => s.order === instance.currentStage);
  if (
    stageDef &&
    !actor.isSuperAdmin &&
    stageDef.approverRole !== actor.role
  ) {
    throw new WorkflowError(
      `Stage ${instance.currentStage} requires role "${stageDef.approverRole}", got "${actor.role}".`
    );
  }

  const entry: ApprovalDecisionRecord = {
    stageOrder: instance.currentStage,
    stageNameEn: stageDef?.nameEn ?? `Stage ${instance.currentStage}`,
    stageNameAr: stageDef?.nameAr ?? `المرحلة ${instance.currentStage}`,
    actorUserId: actor.userId,
    actorName: actor.name,
    actorRole: actor.role,
    decision: actor.decision,
    comment: actor.comment,
    decidedAt: nowIso,
  };

  if (actor.decision === 'rejected') {
    return {
      ...instance,
      status: 'rejected',
      history: [...instance.history, entry],
    };
  }

  const idx = instance.activeStageOrders.indexOf(instance.currentStage);
  const nextOrder = idx >= 0 && idx + 1 < instance.activeStageOrders.length
    ? instance.activeStageOrders[idx + 1]
    : null;

  return {
    ...instance,
    currentStage: nextOrder ?? instance.currentStage,
    status: nextOrder === null ? 'approved' : 'pending',
    history: [...instance.history, entry],
  };
}

export function createOutboxEvent(input: {
  id: string;
  tenantId: string;
  eventType: string;
  aggregateModel: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  maxAttempts?: number;
}): OutboxEventRecord {
  return {
    id: input.id,
    tenantId: input.tenantId,
    eventType: input.eventType,
    aggregateModel: input.aggregateModel,
    aggregateId: input.aggregateId,
    idempotencyKey: input.idempotencyKey ?? `${input.tenantId}:${input.eventType}:${input.aggregateId}:${input.id}`,
    payload: input.payload,
    status: 'pending',
    attempts: 0,
    maxAttempts: input.maxAttempts ?? 5,
    createdAt: new Date().toISOString(),
  };
}

export function markOutboxAttemptFailed(event: OutboxEventRecord, errorMessage: string): OutboxEventRecord {
  const attempts = event.attempts + 1;
  return {
    ...event,
    attempts,
    lastError: errorMessage,
    status: attempts >= event.maxAttempts ? 'dead_letter' : 'failed',
  };
}
