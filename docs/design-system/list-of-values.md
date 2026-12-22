# Manara List of Values (LOV)

## Purpose

`LovField` is the reusable, Oracle Forms-inspired value picker for Manara forms. It keeps the operator in the current task while exposing a searchable record group and returning a stable key to the calling form.

## Interaction contract

- The field displays the selected record's localized label and its stable key.
- The lookup opens from the adjacent button or the `F9` shortcut.
- Search covers code, Arabic/English labels, and descriptions for local record groups.
- Large local lists progressively reveal more rows; remote sources receive the query and an `AbortSignal`.
- Selecting a row returns its key and full option. Optional `returnValues` populate related DynamicForm items.
- Clear, loading, empty, error, selected, disabled, and keyboard-focus states are explicit.
- Escape closes the Radix dialog; focus is moved into search when it opens and restored by the dialog primitive.

## Local record group

```tsx
{
  name: 'branchId',
  labelAr: 'الفرع',
  labelEn: 'Branch',
  type: 'lov',
  lovOptions: [
    {
      value: 'branch-001',
      labelAr: 'الفرع الرئيسي',
      labelEn: 'Main Branch',
      descriptionAr: 'صنعاء',
      descriptionEn: 'Sanaa',
      returnValues: { branchName: 'Main Branch' },
    },
  ],
}
```

## Remote record group

Pass `loadOptions(query, signal)` to `LovField` when the record group is backed by an API. The loader should:

1. Call a tenant- and branch-scoped API endpoint; never trust client-provided tenant identifiers.
2. Enforce the caller's permission to read the target entity on the server.
3. Apply query length limits, deterministic ordering, and a bounded result page.
4. Respect the supplied abort signal and return `LovOption[]`.

Example:

```tsx
<LovField
  label="Student"
  language="en"
  value={studentId}
  loadOptions={(query, signal) => searchStudents({ query, signal })}
  onChange={(key, option) => {
    setStudentId(key);
    setStudentName(option?.labelEn ?? '');
  }}
/>
```

## Design and accessibility

The component consumes Manara semantic tokens and shared primitives, supports Arabic/English labels and explicit text direction, uses a labelled modal dialog and semantic table headers, and keeps all actions keyboard reachable. Feature modules should use `DynamicForm`'s `type: 'lov'` for schema-driven forms rather than implementing their own lookup dialog.
