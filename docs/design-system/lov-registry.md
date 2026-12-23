# Manara LOV Registry

The shared LOV registry gives SIS, academics, HR, finance, and procurement forms stable names for reusable record groups.

## Canonical keys

| Key | Entity | Suggested permission |
| --- | --- | --- |
| `sis.students` | Students | `students.read` |
| `sis.guardians` | Guardians | `guardians.read` |
| `core.branches` | Branches | `branches.read` |
| `academics.years` | Academic years | `academic-years.read` |
| `academics.terms` | Terms | `terms.read` |
| `academics.courses` | Courses | `courses.read` |
| `hr.employees` | Employees | `employees.read` |
| `finance.fee-items` | Fee items | `fee-items.read` |
| `finance.accounts` | Accounts | `accounts.read` |
| `procurement.suppliers` | Suppliers | `suppliers.read` |

## Register a source

Use `defineLovRegistry` to validate and freeze a registry object. A source can provide local `options` or a remote `loadOptions(query, signal)` function. Remote sources can declare `minQueryLength`, `cacheKey`, and a permission hint.

```tsx
const lovRegistry = defineLovRegistry({
  [MANARA_LOV_KEYS.students]: {
    permission: 'students.read',
    minQueryLength: 2,
    cacheKey: 'sis-students',
    loadOptions: (query, signal) => api.students.lookup({ query, signal }),
  },
});
```

## Consume from a dynamic form

```tsx
const schema: DynamicFormField[] = [{
  name: 'studentId',
  labelAr: 'الطالب',
  labelEn: 'Student',
  type: 'lov',
  lovSource: MANARA_LOV_KEYS.students,
}];

<DynamicForm schema={schema} lovRegistry={lovRegistry} ... />
```

## Security boundary

`permission` is metadata for the consuming feature and must not be treated as an authorization check. Every remote lookup endpoint must independently authenticate the caller, enforce entity permissions, apply tenant and branch scoping from trusted server-side context, limit query length and result size, and audit access where required. Never accept a tenant ID supplied only by the browser as an authorization boundary.

## Return items

An option may include `returnValues` to populate dependent form fields when selected. These values are presentation/form convenience only; the server must validate all submitted identifiers and relationships again.
