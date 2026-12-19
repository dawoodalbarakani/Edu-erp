# Workflow, Approval, Automation & Outbox Architecture

## 1. Workflow & Approval Engines (`@momken/workflows`)
Currently, `@manara/core` implements `advanceApprovalRequest()` for a fixed list of 5 school-centric `entityType` strings (`admission`, `student_transfer`, `fee_waiver`, `purchase_order`, `leave_request`), while `AdmissionsController` implements a separate hardcoded `ALLOWED_TRANSITIONS` map.

### Target Separation
1. **Generic State Machine Engine**:
   - Declarative workflow definition attached to any registered `modelCode` (`draft -> submitted -> approved -> posted -> cancelled`).
   - Transitions define `allowedFrom[]`, `toState`, `guardExpression` (evaluated by safe AST evaluator), `requiredPermission`, and `onEnterActions[]`.
2. **Multi-Stage Approval Engine**:
   - Supports sequential, parallel-quorum, and conditional threshold stages (e.g., `amount > 10000` triggers CFO stage via safe AST condition).
   - Supports delegation, SLA escalation timers (via `apps/scheduler`), recall, and immutable `ApprovalDecisionLog`.

## 2. Transactional Outbox & Automation Engine
```
[API / UseCase Transaction]
   |-- Mutate Domain Entity
   |-- Append AuditLog
   '-- Insert OutboxEvent (status='pending', tenantId, eventType, payloadJson)
          |
          v  (Polling / Trigger Relay)
[BullMQ Queue: momken-events]
          |
          +--> AutomationRuleMatcher (model.updated / state.changed / schedule)
          |       '-- Safe Actions: assign_task, send_notification, call_webhook, allocate_seq
          '-- Dead Letter Queue (DLQ) + Retry Replay UI after maxAttempts
```
- Guarantees **at-least-once** event delivery without dual-write data loss between PostgreSQL and Redis.
- Automation rules require idempotency keys (`eventId + ruleId`) so retries never duplicate invoices or notifications.
