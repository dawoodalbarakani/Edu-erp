import test from 'node:test';
import assert from 'node:assert/strict';
import { ErpKernel, KernelLifecycleError, resolveModuleLoadOrder, type ErpModuleManifest } from './index';

const coreMod: ErpModuleManifest = {
  code: 'core.kernel',
  version: '1.0.0',
  nameEn: 'Core Kernel',
  nameAr: 'نواة النظام',
  descriptionEn: 'Core runtime',
  descriptionAr: 'نواة التشغيل',
  category: 'kernel',
  isCoreLocked: true,
  dependencies: [],
};

const baseMod: ErpModuleManifest = {
  code: 'base',
  version: '1.0.0',
  nameEn: 'Base Foundation',
  nameAr: 'البنية التأسيسية',
  descriptionEn: 'Company, branch, currency',
  descriptionAr: 'الشركات والفروع والعملات',
  category: 'foundation',
  dependencies: ['core.kernel'],
};

const schoolMod: ErpModuleManifest = {
  code: 'school',
  version: '1.0.0',
  nameEn: 'School ERP',
  nameAr: 'نظام المدارس',
  descriptionEn: 'K-12 reference application',
  descriptionAr: 'تطبيق المدارس المرجعي',
  category: 'vertical',
  dependencies: ['base'],
};

test('resolveModuleLoadOrder sorts manifests topologically and rejects cycles', () => {
  const ordered = resolveModuleLoadOrder([schoolMod, baseMod, coreMod]);
  assert.deepEqual(
    ordered.map((m) => m.code),
    ['core.kernel', 'base', 'school']
  );

  assert.throws(
    () =>
      resolveModuleLoadOrder([
        { ...coreMod, dependencies: ['base'] },
        { ...baseMod, dependencies: ['core.kernel'] },
      ]),
    KernelLifecycleError
  );
});

test('ErpKernel enforces dependency prerequisites, core-lock, and dependent disable checks', async () => {
  const kernel = new ErpKernel();
  kernel.registerManifest(coreMod);
  kernel.registerManifest(baseMod);
  kernel.registerManifest(schoolMod);

  // Missing dependency blocked
  assert.throws(() => kernel.installForTenant('ten-1', 'school'), KernelLifecycleError);

  kernel.installForTenant('ten-1', 'core.kernel');
  kernel.installForTenant('ten-1', 'base');
  kernel.installForTenant('ten-1', 'school');

  // Cannot disable core-locked or depended-on modules
  assert.throws(() => kernel.disableForTenant('ten-1', 'core.kernel'), KernelLifecycleError);
  assert.throws(() => kernel.disableForTenant('ten-1', 'base'), KernelLifecycleError);

  kernel.disableForTenant('ten-1', 'school');
  kernel.disableForTenant('ten-1', 'base');
  assert.deepEqual(Array.from(kernel.getActiveModuleCodes('ten-1')), ['core.kernel']);

  let hookRan = false;
  kernel.registerModelHook('school.student', 'afterCreate', () => {
    hookRan = true;
  });
  await kernel.runModelHooks('afterCreate', {
    tenantId: 'ten-1',
    modelCode: 'school.student',
    payload: { id: 'stu-1' },
  });
  assert.equal(hookRan, true);
  assert.throws(() => kernel.registerManifest(coreMod), KernelLifecycleError);
});
