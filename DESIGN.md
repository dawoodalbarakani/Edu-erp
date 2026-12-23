# Manara Design Language

> **Manara Beacon** is the native visual and interaction language of Edu-ERP. It is designed for people who operate educational institutions every day: clear under pressure, calm at scale, and equally fluent in Arabic and English.

## Design point of view

Manara is not a reskin of SAP Fiori, Microsoft Dynamics, or another ERP. It borrows proven enterprise interaction patterns where they improve task completion, but owns its visual identity, terminology, rhythm, and component behavior.

The metaphor is a **beacon**: a steady point of orientation across many branches, roles, records, and workflows. The interface should make the next action obvious without competing with the work.

### Product principles

1. **Operational clarity** — prioritize the record, its state, its owner, and its next action.
2. **Quiet confidence** — use color to communicate meaning, never as decoration.
3. **Arabic-native, not Arabic-adapted** — RTL is a first-class layout direction; mirrored geometry must remain intentional.
4. **Information with structure** — dense tables and analytical views are welcome when hierarchy and scanning remain clear.
5. **Progressive disclosure** — keep frequent actions visible and advanced configuration close to the object it affects.
6. **Trust by feedback** — every mutation has a visible result; risky actions are confirmed and recoverable.

## Brand and visual signature

- Product language: **Manara / منارة**.
- Design language: **Manara Beacon / لغة منارة**.
- Signature color: **Beacon Teal** — a deep, measured teal that signals focus and dependable action.
- Supporting color: **Warm Brass** — `--brand-brass` and `--brand-brass-soft`, reserved for emphasis and due-date highlights; it is not a second primary.
- Visual character: architectural, precise, humane, and information-led.
- Avoid copying vendor-specific Fiori blue, Dynamics purple, or generic dashboard gradients.

## Color tokens

The source of truth for runtime color values is `apps/web/src/index.css`. Consume semantic variables in components; do not hard-code palette hex values in feature UI.

| Token | Light | Dark | Use |
|---|---:|---:|---|
| Canvas / background | `#f6f7f3` | `#11161c` | Main workspace |
| Text / foreground | `#172321` | `#f2f5f8` | Primary text |
| Surface / card | `#ffffff` | `#1a212a` | Records and panels |
| Beacon Teal / primary | `#176b62` | `#69c2ae` | Main action, active navigation, focus |
| Primary foreground | `#ffffff` | `#102b27` | Text on primary |
| Soft teal / accent | `#e7f1ec` | `#173b35` | Selected and highlighted surfaces |
| Muted text | `#526760` | `#96a8ba` | Supporting information |
| Border | `#d9e2db` | `#2a3542` | Dividers and control boundaries |
| Success | `#26734d` | `#4ade80` | Completed and healthy |
| Warning | `#94601c` | `#fbbf24` | Attention required |
| Danger | `#c62828` | `#f87171` | Destructive or failed |
| Info | `#386f8a` | `#60a5fa` | Neutral informational state |
| Warm Brass | `#94601c` | `#d7b36a` | Secondary emphasis and due-date highlights |
| Brass surface | `#f7eddb` | `#3a3020` | Low-emphasis brass background |

### Color rules

- Use `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, and semantic status variables.
- Do not use primary teal for success; success has its own semantic green.
- Warning, danger, success, and info must be distinguishable without color alone: pair color with a label or icon.
- Keep the canvas neutral. Reserve the signature color for orientation and action.
- The legacy `fiori-horizon` preset remains mapped to Beacon Teal for saved organization settings; new installations default to `manara-beacon`.

## Typography

- Latin UI: **Plus Jakarta Sans**.
- Arabic UI: **IBM Plex Sans Arabic**.
- Numeric identifiers and technical values: **IBM Plex Mono**, only where fixed-width alignment improves comparison.
- Body copy: 14–15px baseline, comfortable line-height; Arabic body line-height 1.6.
- Page titles: clear, compact, and task-specific. Avoid decorative eyebrow labels.
- Tabular values: use `tabular-nums`; align quantities, dates, amounts, and identifiers consistently.
- Do not use monospace as decoration.

## Layout and density

- Desktop-first operational workspace, responsive down to 390px.
- Default page frame is fluid. Use dense full-width layouts for data work and narrower editorial frames only for reading or focused setup.
- Use compact density for expert/high-volume operators and comfortable density as the default.
- Prefer one strong page hierarchy over nested cards. Use borders and spacing to distinguish regions.
- Tables are first-class work surfaces: sticky or clear headers, explicit sorting, visible filters, column control, row selection, and bulk actions where appropriate.
- Keep primary actions in predictable locations. Destructive actions must be visually distinct and confirmed.
- Avoid pill-shaped decoration. Use compact status labels with text and clear semantic meaning.

## Shape, depth, and motion

- Balanced radius is the default (`0.5rem`); sharp is suitable for dense controls, soft is reserved for a deliberate surface.
- Use subtle surface shadows for separation, not floating-card decoration.
- Motion communicates state change: short, restrained transitions; no gratuitous entrance choreography.
- Respect reduced-motion preferences in any newly introduced animation.
- Focus states must remain visible in both themes.

## Component language

The shared component source is `packages/ui/src/components`; export reusable components through `packages/ui/src/index.ts`.

- **Action**: Button — primary, secondary, outline, ghost, destructive.
- **Input**: Input, NativeSelect, Textarea, Label — explicit labels and validation.
- **Surface**: Card, CardHeader, CardTitle, CardContent — avoid card nesting.
- **Status**: StatusText and ObjectStatus — semantic tone plus readable label.
- **Data work**: DynamicDataTable, MetricStrip, AnalyticalListPage — search, sort, density, selection, export, and accessible state.
- **Object work**: ObjectPage, ObjectPageRelatedRecords, and ObjectTimeline — identity, status, key facts, actions, relationships, and activity.
- **Feedback**: EnterprisePageState — loading, empty, error, and offline states must be designed, not left blank.

New abstractions should be extracted only when the same intent appears in at least three places. Keep one-off compositions local.

## Bidirectional behavior

- The document direction is explicit: `dir="rtl"` for Arabic and `dir="ltr"` for English.
- Prefer logical CSS properties (`start`, `end`, `ms`, `me`, `ps`, `pe`) over physical left/right.
- Mirror directional icons only when their meaning is directional; never mirror brand marks, charts, or universal symbols.
- Mixed-direction values (email, phone, URLs, codes, account numbers) must declare their own direction.
- Verify table alignment, pagination, drawers, breadcrumbs, keyboard order, and charts in both directions.

## Manara product language

The interface speaks like a capable operations partner: direct, respectful, calm, and specific.

- Name actions with verbs: **Save / حفظ**, **Approve / اعتماد**, **Transfer / نقل**, **Reconcile / تسوية**.
- Prefer concrete object names over generic labels such as “Item” or “Data”.
- State what happened, what was affected, and what the user can do next.
- Errors explain the cause when known and provide a recovery action.
- Empty states explain why the area is empty and how to create or find the first record.
- Avoid hype, exclamation marks, blame, vague “Something went wrong” messages, and vendor jargon.
- Arabic copy should be modern, concise Modern Standard Arabic; avoid literal English syntax and inconsistent terminology.

## Accessibility and states

- Keyboard access and visible focus are required for all interactive controls.
- Use semantic HTML, accessible names, and correct table/header relationships.
- Maintain WCAG AA contrast for body text and controls.
- Loading, empty, error, offline, disabled, hover, selected, and focus states are part of the component contract.
- Never communicate status through color alone.

## Governance

1. Runtime tokens live in `apps/web/src/index.css`; semantic component APIs live in `packages/ui`.
2. Feature modules consume tokens and shared components rather than inventing local palettes.
3. Changes to a semantic token require updating this document and checking both light/dark plus Arabic/English.
4. Keep legacy preset identifiers compatible until persisted organization settings have a migration path.
5. A design-system change is not complete until typecheck, tests, and production build pass in CI.
