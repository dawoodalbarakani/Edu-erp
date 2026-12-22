import type { IrModelDef } from '@momken/metadata';
import type { ActionPermissionKey, IrFieldRule, IrRecordRule, RoleGrantDef } from '@momken/security';

export type ModuleCategory = 'kernel' | 'foundation' | 'vertical' | 'integration';
export type ModuleLifecycleStatus =
  | 'uninstalled'
  | 'installed'
  | 'disabled'
  | 'upgrading';

export interface ModulePermissionSpec {
  moduleCode: string;
  actions: ActionPermissionKey[];
}

export interface ModuleNavigationSpec {
  code: string;
  moduleCode: string;
  groupKey: string;
  labelEn: string;
  labelAr: string;
  iconName: string;
  route: string;
  requiredPermission?: string;
  sortOrder: number;
}

export interface ModuleActionSpec {
  code: string;
  moduleCode: string;
  actionType: ActionPermissionKey;
  labelEn: string;
  labelAr: string;
  scope: 'toolbar' | 'row' | 'bulk';
  requiresConfirmation?: boolean;
}

export interface ModuleSequenceSpec {
  key: string;
  labelEn: string;
  labelAr: string;
  prefix: string;
  pattern: string;
  padding: number;
  resetCycle: 'never' | 'yearly' | 'monthly';
}

export interface ErpModuleManifest {
  code: string;
  version: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: ModuleCategory;
  isCoreLocked?: boolean;
  dependencies: string[];
  permissions?: ModulePermissionSpec[];
  defaultRoles?: RoleGrantDef[];
  models?: IrModelDef[];
  recordRules?: IrRecordRule[];
  fieldRules?: IrFieldRule[];
  sequences?: ModuleSequenceSpec[];
  navigation?: ModuleNavigationSpec[];
  actions?: ModuleActionSpec[];
}

export interface TenantInstalledModule {
  tenantId: string;
  moduleCode: string;
  version: string;
  status: ModuleLifecycleStatus;
  installedAt: string;
  updatedAt: string;
}

export type HookPhase = 'beforeCreate' | 'afterCreate' | 'beforeUpdate' | 'afterUpdate' | 'afterTransition';

export interface ModelHookContext {
  tenantId: string;
  modelCode: string;
  recordId?: string;
  payload: Record<string, unknown>;
  actorUserId?: string;
}

export type ModelHookHandler = (ctx: ModelHookContext) => Promise<void> | void;

export class KernelLifecycleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KernelLifecycleError';
  }
}

export function resolveModuleLoadOrder(manifests: ErpModuleManifest[]): ErpModuleManifest[] {
  const byCode = new Map<string, ErpModuleManifest>();
  for (const m of manifests) {
    if (byCode.has(m.code)) {
      throw new KernelLifecycleError(`Duplicate module manifest "${m.code}".`);
    }
    byCode.set(m.code, m);
  }

  for (const m of manifests) {
    for (const dep of m.dependencies) {
      if (!byCode.has(dep)) {
        throw new KernelLifecycleError(`Module "${m.code}" declares missing dependency "${dep}".`);
      }
    }
  }

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const m of manifests) {
    inDegree.set(m.code, m.dependencies.length);
    for (const dep of m.dependencies) {
      const list = dependents.get(dep) ?? [];
      list.push(m.code);
      dependents.set(dep, list);
    }
  }

  const queue: string[] = [];
  for (const [code, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(code);
  }
  queue.sort();

  const ordered: ErpModuleManifest[] = [];
  while (queue.length > 0) {
    const code = queue.shift()!;
    ordered.push(byCode.get(code)!);
    for (const next of dependents.get(code) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
        queue.sort();
      }
    }
  }

  if (ordered.length !== manifests.length) {
    throw new KernelLifecycleError('Circular module dependency detected.');
  }
  return ordered;
}

export class ErpKernel {
  private readonly manifests = new Map<string, ErpModuleManifest>();
  private readonly tenantModules = new Map<string, Map<string, TenantInstalledModule>>();
  private readonly hooks = new Map<string, ModelHookHandler[]>();

  registerManifest(manifest: ErpModuleManifest): void {
    if (this.manifests.has(manifest.code)) {
      throw new KernelLifecycleError(`Duplicate module manifest "${manifest.code}".`);
    }
    this.manifests.set(manifest.code, structuredClone(manifest));
  }

  listManifests(): ErpModuleManifest[] {
    return resolveModuleLoadOrder(Array.from(this.manifests.values()));
  }

  getManifest(moduleCode: string): ErpModuleManifest | undefined {
    const manifest = this.manifests.get(moduleCode);
    return manifest ? structuredClone(manifest) : undefined;
  }

  getTenantModules(tenantId: string): TenantInstalledModule[] {
    const map = this.tenantModules.get(tenantId);
    return map ? Array.from(map.values()) : [];
  }

  getActiveModuleCodes(tenantId: string): Set<string> {
    const set = new Set<string>();
    for (const item of this.getTenantModules(tenantId)) {
      if (item.status === 'installed') set.add(item.moduleCode);
    }
    return set;
  }

  installForTenant(tenantId: string, moduleCode: string, nowIso = new Date().toISOString()): TenantInstalledModule {
    const manifest = this.manifests.get(moduleCode);
    if (!manifest) throw new KernelLifecycleError(`Module "${moduleCode}" is not registered.`);

    const tenantMap = this.tenantModules.get(tenantId) ?? new Map<string, TenantInstalledModule>();
    this.tenantModules.set(tenantId, tenantMap);

    for (const dep of manifest.dependencies) {
      const depState = tenantMap.get(dep);
      if (!depState || depState.status !== 'installed') {
        throw new KernelLifecycleError(`Cannot install "${moduleCode}": required dependency "${dep}" is not active.`);
      }
    }

    const record: TenantInstalledModule = {
      tenantId,
      moduleCode,
      version: manifest.version,
      status: 'installed',
      installedAt: tenantMap.get(moduleCode)?.installedAt ?? nowIso,
      updatedAt: nowIso,
    };
    tenantMap.set(moduleCode, record);
    return record;
  }

  disableForTenant(tenantId: string, moduleCode: string, nowIso = new Date().toISOString()): TenantInstalledModule {
    const manifest = this.manifests.get(moduleCode);
    if (!manifest) throw new KernelLifecycleError(`Module "${moduleCode}" is not registered.`);
    if (manifest.isCoreLocked) {
      throw new KernelLifecycleError(`Core module "${moduleCode}" is locked and cannot be disabled.`);
    }
    const tenantMap = this.tenantModules.get(tenantId);
    const existing = tenantMap?.get(moduleCode);
    if (!existing) throw new KernelLifecycleError(`Module "${moduleCode}" is not installed for tenant.`);

    for (const other of tenantMap!.values()) {
      if (other.moduleCode === moduleCode || other.status !== 'installed') continue;
      const otherManifest = this.manifests.get(other.moduleCode);
      if (otherManifest?.dependencies.includes(moduleCode)) {
        throw new KernelLifecycleError(
          `Cannot disable "${moduleCode}": active module "${other.moduleCode}" depends on it.`
        );
      }
    }

    const updated: TenantInstalledModule = { ...existing, status: 'disabled', updatedAt: nowIso };
    tenantMap!.set(moduleCode, updated);
    return updated;
  }

  registerModelHook(modelCode: string, phase: HookPhase, handler: ModelHookHandler): void {
    const key = `${modelCode}:${phase}`;
    const list = this.hooks.get(key) ?? [];
    list.push(handler);
    this.hooks.set(key, list);
  }

  async runModelHooks(phase: HookPhase, ctx: ModelHookContext): Promise<void> {
    const key = `${ctx.modelCode}:${phase}`;
    for (const handler of this.hooks.get(key) ?? []) {
      await handler(ctx);
    }
  }
}
