# School ERP Reference Module Boundary (`modules/school`)

## 1. Purpose
`modules/school` serves as the **first reference vertical application** running atop the Momken ERP Core Framework, proving that a full-scale multi-branch K-12 ERP can operate purely as an installable module without leaking industry logic into Core.

## 2. Boundary Refactoring Rules
| Existing Component | Target Owner | Refactoring Action |
| --- | --- | --- |
| `ErpModule`, `Sequence`, `Configuration`, `GlobalVariable`, `ApprovalWorkflow`, `PrintTemplate`, `AuditLog`, `SystemLog`, `BatchIoJob` | Core (`@momken/kernel`, `@momken/configuration`, etc.) | Remove `@manara/domain` imports (`SystemRole`, `NavSectionId`); accept generic strings/contracts. |
| `User`, `Role`, `Permission`, `UserGroup`, `Session`, `SecurityPolicy` | Core (`@momken/identity`, `@momken/security`) | Add `Tenant` & `TenantMembership`; keep school roles (`teacher`, `parent`, `student`) as seed data registered by `modules/school` manifest. |
| `Organization`, `Branch`, `Department` | `modules/base` / `modules/company` | Generic legal entity & multi-branch organizational unit reusable by Hospital, Pharmacy, Retail, School. |
| `Guardian`, `Party`, Contacts | `modules/party` + `modules/school` | Generic `Party` contact graph in `modules/party`; school-specific `StudentGuardian` & pickup authorization in `modules/school`. |
| `Admissions`, `SIS (Student 360, Behavior, Health, Clearance)`, `Academics`, `Attendance`, `Exams`, `School Fees`, `Library`, `Transport` | `modules/school` | Registered via `schoolModuleManifest` (`permissions`, `sequences`, `workflows`, `navigation`, `uiDocuments`). |
| `Account`, `JournalEntry`, `Payroll`, `InventoryItem`, `PurchaseOrder` | Future standalone modules (`modules/accounting`, `modules/hr`, `modules/inventory`) | Keep working in Phase 1–6 via compatibility bridges; extract cleanly into dedicated installable modules once Core stabilizes. |
