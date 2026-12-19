# Runtime Kernel & Installable Module Engine

## 1. Current Gap
- `@manara/core` currently defines `ErpModuleDef` metadata (`code`, `dependencies`, `isCoreLocked`, `isActive`) and toggles a flag, but has **no runtime kernel lifecycle**, **no topological dependency validator**, **no contract/hook registration**, and **no tenant-scoped module installation state**.
- School domain types (`SystemRole`, `NavSectionId`) are imported directly inside `@manara/core/src/domain/entities.ts`.

## 2. Target Kernel Architecture (`@momken/kernel`)
Every installable module exposes a strictly typed manifest implementing `ErpModuleManifest`:
```ts
export interface ErpModuleManifest {
  code: string;                  // e.g. 'core.identity', 'erp.school'
  version: string;               // semver
  category: 'kernel' | 'foundation' | 'vertical' | 'integration';
  dependencies: string[];        // topological install order enforced
  permissions: PermissionDef[];  // module.resource.action
  models: ModelDef[];            // static + dynamic model descriptors
  sequences: SequenceSeed[];
  workflows: WorkflowSeed[];
  navigation: NavigationSeed[];
  actions: ActionSeed[];
  uiDocuments: UiDocumentSeed[];
  migrationsTag?: string;
}
```

### Lifecycle State Machine
`uninstalled -> installing -> installed (active) <-> disabled -> upgrading -> uninstalled`
- **Install**: Validates dependencies (cycle detection + missing dependency check), checks version compatibility, registers permissions/models/sequences/nav/UI documents for the target `tenantId`, emits `module.installed` outbox event.
- **Upgrade**: Applies idempotent metadata diff + schema migration checks.
- **Enable / Disable**: Core-locked modules cannot be disabled; disabling a module cascades a dependency warning and immediately gates its routes, actions, navigation entries, and scheduled jobs at runtime.
- **Uninstall**: Blocked if dependent active modules exist; soft-archives module metadata without dropping tenant audit logs.
