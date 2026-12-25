# Domain Model and Business Ownership Map

Updated: 2026-12-25

## Evidence and confidence

This map is derived from the current Prisma schema, package layout, tests, and implementation documents. It is a code-backed map, not a signed school operating policy. Where a business transition or rule is not explicit in the schema, it is marked **needs domain-owner confirmation** rather than presented as settled fact.

The architecture remains a modular monolith. A business area is a model and ownership boundary, not a requirement to deploy a separate service.

## Shared language

| Term | Meaning in the current model | Do not confuse with |
|---|---|---|
| Tenant | SaaS isolation and subscription boundary; owns organizations and tenant memberships | School organization or physical branch |
| Organization | School/legal operating entity within a tenant | Tenant or campus |
| Branch | Campus/location under an organization; owns branch-scoped students and operational records | Organization-wide policy |
| User | Login/security principal with roles, branch memberships, sessions, and tenant memberships | Student, guardian, employee, or teacher person record |
| Student | Learner record with a student number and branch relationship | Login account or admission application |
| Guardian | Person responsible for one or more students; linked through StudentGuardian | Parent login account |
| Admission | Applicant/application record with a target grade, stage, and optional link to the resulting student | Student or enrollment |
| Enrollment | Student's placement in a branch, academic year, and section; unique per student and academic year | Admission decision |
| Employee | Staff employment record tied to a branch, department, and position | User login account |
| Teacher | Teaching profile attached one-to-one to an Employee | A separate person unrelated to HR |
| Academic year / term | Organization's dated academic cycle and its terms | Calendar year |
| Grade level | Education stage/grade definition | Section or classroom |
| Section | Branch-specific teaching group for a grade level, optionally assigned a classroom and homeroom teacher | Grade level |
| Student invoice | Amount owed by a student, with invoice lines and payment allocations | Payment or receipt |
| Payment | Money received, with an optional idempotency key and one or more allocations | Invoice or receipt |
| Payment allocation | Amount of a payment applied to a particular invoice | The payment itself |
| Receipt | Issued record for a payment; schema currently allows one receipt per payment | Payment allocation |
| Attendance | Official student attendance record for a date and optional period | Raw biometric punch |
| Biometric punch | Raw device event awaiting resolution to a person/entity | Corrected attendance record |
| Transport route / trip | Reusable route definition versus a dated service run | Each other |
| Approval workflow / request | Reusable approval definition versus one request instance | Approval decision history |

The current schema establishes the distinctions above through separate models and relations. Product labels and localized display names should use this language consistently.

## Business areas and current ownership

| Business area | Main records | Current code ownership / status | Primary responsibility |
|---|---|---|---|
| Tenant and organization | Tenant, TenantMembership, Organization, Branch, settings, module installations | Database schema plus API/platform services | Tenant isolation, organization structure, branch configuration |
| Identity and access | User, Role, Permission, UserRole, RolePermission, UserBranch, Session | `packages/identity`, `packages/security`, `packages/core` platform contracts | Authentication, membership, authorization, sessions |
| Student lifecycle | Admission, AdmissionDocument, AdmissionGuardian, Student, Guardian, StudentGuardian, Enrollment, StudentTransfer, StudentClearance, student records | SIS module exists; related logic is still distributed across domain/API code | Applicant-to-student journey, guardian links, enrollment and student records |
| Academic planning and outcomes | AcademicYear, AcademicTerm, EducationStage, GradeLevel, Section, ClassRoom, Subject, Curriculum, Timetable, Examination, Assessment, Grade, ReportCard, Transcript, lesson and promotion records | School domain and API modules; ownership is transitional | Academic calendar, class placement, teaching plans, assessment and outcomes |
| Attendance and student care | Attendance, AttendanceCorrection, biometric devices/punches, clinic visits, health profile, vaccination, counselor notes, behavior records | Schema plus school/API modules | Official attendance, correction history, care and intervention records |
| Finance and accounting | FeeStructure, StudentInvoice, InvoiceLine, Payment, PaymentAllocation, Receipt, Refund, Account, JournalEntry, payroll/accounting support | Schema is broad; dedicated code ownership should be consolidated | Student billing, collections, allocations, accounting periods and ledger |
| People and HR | Department, Position, Employee, Teacher, EmploymentContract, LeaveRequest, EmployeeAttendance, Payroll, Payslip, loans | Schema plus API/domain modules | Employment lifecycle, staffing, leave, payroll and teaching profiles |
| Transport | Vehicle, TransportRoute, TransportTrip, TripLocationPing, TripStudentBoarding, TransportAssignment | Schema and transport-related API/domain modules | Route planning, daily trips, GPS and student boarding |
| Library, inventory, procurement and facilities | LibraryBook, BookCopy, Borrowing, Warehouse, InventoryItem, StockMovement, Supplier, PurchaseOrder, PurchaseReceipt, Facility, MaintenanceRequest | Schema plus API/domain modules | Physical resources, stock movement, purchasing and facilities |
| Communication and engagement | Announcement, Notification, NotificationTemplate, read receipts, message dispatch, news, events, polls | `packages/messaging` plus API/domain modules | Message creation, delivery, read state and engagement |
| Documents and approvals | Document, Attachment, ApprovalWorkflow, ApprovalRequest, PrintTemplate | `packages/documents`, `packages/workflows` and API | Document lifecycle, approval definition and request processing |
| Reporting and analytics | ReportCard, Transcript, report configuration, BatchExportJob, StudentRiskSnapshot | `packages/reporting` plus school/API modules | Read models, exports, early warning and management reporting |
| Platform configuration and metadata | Configuration, GlobalVariable, LocalizationOverride, ErpModule, SystemAction, UserGroup, SecurityPolicy, IrModel, IrField, DynamicRecord, UiDocument, SecretRef, OutboxEvent | `packages/core`, `packages/configuration`, `packages/metadata`, `packages/kernel` | Extensibility, runtime configuration, policy, metadata and cross-area handoffs |

The table distinguishes schema ownership from code ownership. Several business areas have extensive database models but do not yet have a single, clearly isolated application package. Do not infer that a package boundary already exists just because a model family exists.

## Important record lifecycles

### Admission to enrollment

1. An Admission represents an applicant and contains a stage and target grade.
2. The admission record may point to the resulting Student through `enrolledStudentId`.
3. Enrollment records the Student's branch, academic year, and section.
4. The database enforces one Enrollment per Student and academic year.

The exact allowed admission stages, decision authority, and conditions for creating Student/Enrollment records need confirmation from school operations. Keep admission history separate from the long-lived Student record.

### Student and guardian

- StudentGuardian is the link between Student and Guardian.
- The link stores relationship, primary-guardian status, and pickup authorization.
- The pair is the unique identity of the relationship.
- A guardian can be linked to more than one student; a student can have more than one guardian.

Guardian login access is a User/Identity concern and must not be inferred from the existence of a Guardian record.

### Employee and teacher

- Employee is the employment record.
- Teacher is a one-to-one teaching profile attached to Employee.
- Teacher-specific workload and timetable rules belong to the academic staffing workflow, while employment status and contracts belong to HR.
- Do not create a second person record when an employee becomes a teacher.

### Billing and payment

- StudentInvoice represents the amount due.
- Payment represents money received and supports an idempotency key.
- PaymentAllocation connects one payment to one invoice and records the allocated amount.
- Receipt is a separate issued record, unique per payment.

The database relations alone do not prove that payment allocation totals, invoice paid totals, refunds, and receipt issuance are updated atomically. Those rules must be enforced in one transaction and covered by tests before the finance workflow is considered complete.

### Attendance and biometric capture

- Attendance is the official student attendance record, unique by student/date/period.
- AttendanceCorrection is a separate correction record.
- BiometricPunchLog is raw device input with resolution state; it is not itself official attendance.
- Raw punches should be retained for traceability, and corrections should not silently erase the earlier record.

### Transport

- TransportRoute is a reusable path.
- TransportTrip is a dated run with route and vehicle snapshots.
- TripStudentBoarding is unique per trip/student.
- TripLocationPing records time-series location observations.

A trip cancellation or boarding correction must preserve the original event and record who changed it.

### Approvals and asynchronous work

- ApprovalWorkflow defines the reusable approval process.
- ApprovalRequest is an instance for a specific entity.
- OutboxEvent stores a tenant-scoped event record with status, attempt count, next retry time, and processed time.

The presence of OutboxEvent does not prove every cross-area handoff uses it. Each producer/consumer pair must document the event, payload version, idempotency key, retry owner, and dead-letter handling before relying on asynchronous consistency.

## Rules that must be protected

### Enforced directly by the current schema

- Tenant code and slug are unique.
- Organization belongs to a Tenant; Branch belongs to an Organization.
- Student belongs to a Branch.
- Enrollment is unique per Student and academic year.
- Attendance is unique per Student, date, and period.
- Teacher profile is unique per Employee.
- Payment idempotency key is unique when supplied.
- Receipt is unique per Payment.
- TripStudentBoarding is unique per trip/student.
- StudentGuardian is unique per student/guardian pair.

### Rules that need explicit transaction or application-level verification

- Tenant and branch scope is applied to every read and write path, including background jobs and exports.
- Admission decision, Student creation, and Enrollment creation cannot leave partial records.
- Payment allocations cannot exceed the received payment or invoice balance; invoice paid totals and receipt issuance remain consistent under retries.
- Timetable changes cannot double-book a teacher, room, or section.
- Teacher workload respects the configured weekly limit across all relevant schedules.
- Attendance correction records preserve the original entry and identify the actor and reason.
- Repeated transport boarding events are idempotent and cannot create duplicate boarding state.
- Approval requests follow the configured step order and cannot be approved by an unauthorized actor.
- Outbox consumers are safe to retry and do not repeat financial or enrollment side effects.

These are candidate business invariants, not claims that every current code path already enforces them. They are recorded in `docs/TECH-DEBT.md` for characterization and domain-owner confirmation.

## Immediate consistency versus work that may lag

**Must be saved together:** tenant/organization/branch ownership; student enrollment placement; payment and allocation changes; invoice balance updates; receipt issuance; attendance corrections; approval-step decisions. Each operation must be transactional or have an explicitly approved compensation path.

**May be processed asynchronously when the business accepts the delay:** notification delivery, announcement dispatch/read aggregation, report generation, batch exports, transport location ingestion, and integration event delivery. Each asynchronous flow needs a visible pending/failed state, retry policy, idempotency, and an owner for stuck work.

## Business handoffs

| From | To | Handoff fact | Required data | Safety requirement |
|---|---|---|---|---|
| Admissions | Student lifecycle | Applicant admitted / enrollment initiated | Admission ID, branch, target grade, guardian details, decision actor | Idempotent creation; no duplicate student or enrollment |
| HR | Academic staffing | Employee receives or loses teaching profile | Employee ID, employment status, teacher profile, effective date | One teacher profile per employee; access follows employment state |
| Student lifecycle | Finance | Enrollment becomes billable | Student, branch, academic year, grade/fee plan | Fee calculation uses the effective fee plan and is auditable |
| Finance | Notifications | Invoice issued / payment received / refund completed | Invoice/payment/receipt IDs, amounts, currency, recipient | No duplicate financial effect on message retry |
| Academics | Attendance | Scheduled teaching period is held | Student, section, period, date, teacher | Attendance key is stable and corrections are traceable |
| Transport | Guardians / communication | Trip status or boarding state changes | Trip, student, guardian contact, event time | Duplicate GPS/boarding events are safe to process |
| Any business area | Approvals | A record requires a decision | Entity type/ID, workflow version, requester, required approvers | Workflow version is stable for an in-flight request |

The exact event names and ownership need confirmation before publishing them as external integration contracts.

## Migration approach

- Keep the modular monolith; do not split services solely to match the table above.
- Stop new cross-area coupling first by using the existing package contracts and API boundaries.
- Add characterization tests before moving existing business rules.
- For a new boundary, route new writes through the intended owner and preserve compatibility reads during transition.
- Backfill historical records only from authoritative source records; quarantine anything that cannot be verified.
- Reconcile counts and financial totals item by item before switching a workflow.
- Keep audit logs, corrections, original biometric punches, and prior document versions as evidence.
- Use forward migrations and reversible application-level cutovers; do not delete legacy data as a shortcut.

## Decisions still requiring business confirmation

- Which business area is the product's primary differentiator and deserves the deepest model investment.
- Exact admission stages and the point at which an applicant becomes a Student and then an Enrollment.
- Guardian access and authorization rules, including multiple guardians and pickup permissions.
- Finance rules for partial payments, allocation ordering, refunds, receipt timing, and period closing.
- Attendance correction authority and cut-off windows.
- Teacher workload calculation and timetable conflict rules.
- Transport event timing, trip cancellation, and guardian notification expectations.
- Required delay tolerance and retry ownership for each asynchronous handoff.
