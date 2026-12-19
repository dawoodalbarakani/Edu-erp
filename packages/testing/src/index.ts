import type { AuthenticatedContext } from '@momken/identity';
import { ErpKernel, type ErpModuleManifest } from '@momken/kernel';
import { MetadataModelRegistry } from '@momken/metadata';

export interface ModuleTestHarness {
  kernel: ErpKernel;
  metadata: MetadataModelRegistry;
  createContext: (overrides?: Partial<AuthenticatedContext>) => AuthenticatedContext;
  installModules: (tenantId: string, manifests: ErpModuleManifest[]) => void;
}

export function createModuleTestHarness(): ModuleTestHarness {
  const kernel = new ErpKernel();
  const metadata = new MetadataModelRegistry();

  return {
    kernel,
    metadata,
    createContext: (overrides = {}) => ({
      userId: 'usr-test-1',
      email: 'test@momken.local',
      tenantId: 'ten-test-1',
      roleCodes: ['admin'],
      groupCodes: [],
      branchIds: ['br-hq'],
      activeBranchId: 'br-hq',
      isSuperAdmin: false,
      ...overrides,
    }),
    installModules: (tenantId, manifests) => {
      for (const m of manifests) kernel.registerManifest(m);
      for (const m of kernel.listManifests()) {
        kernel.installForTenant(tenantId, m.code);
        for (const model of m.models ?? []) {
          metadata.registerModel(model);
        }
      }
    },
  };
}
