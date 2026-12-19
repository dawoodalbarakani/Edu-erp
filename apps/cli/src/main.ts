import * as fs from 'node:fs';
import * as path from 'node:path';
import { resolveModuleLoadOrder, type ErpModuleManifest } from '@momken/kernel';
import { baseModuleManifest } from '@momken/module-base';
import { partyModuleManifest } from '@momken/module-party';
import { schoolModuleManifest } from '@momken/module-school';
import { inventoryModuleManifest } from '@momken/module-inventory';

const coreStub: ErpModuleManifest = {
  code: 'core.kernel',
  version: '1.0.0',
  nameEn: 'Momken Core Kernel',
  nameAr: 'نواة ممكن',
  descriptionEn: 'Core Runtime Kernel',
  descriptionAr: 'نواة التشغيل',
  category: 'kernel',
  isCoreLocked: true,
  dependencies: [],
};

function cmdValidateModules() {
  const ordered = resolveModuleLoadOrder([
    coreStub,
    baseModuleManifest,
    partyModuleManifest,
    schoolModuleManifest,
    inventoryModuleManifest,
  ]);
  console.log('Validated module load order:');
  ordered.forEach((m, i) => {
    console.log(`  ${i + 1}. ${m.code}@${m.version} [${m.category}] deps=(${m.dependencies.join(', ') || 'none'})`);
  });
}

function cmdCreateModule(rawName: string) {
  const code = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!code) {
    console.error('Usage: momken module create <module-code>');
    process.exit(1);
  }
  const dir = path.resolve(process.cwd(), 'modules', code);
  if (fs.existsSync(dir)) {
    console.error(`Module directory already exists: modules/${code}`);
    process.exit(1);
  }
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: `@momken/module-${code}`,
      version: '1.0.0',
      private: true,
      type: 'module',
      main: './src/index.ts',
      types: './src/index.ts',
      exports: { '.': './src/index.ts' },
    }, null, 2) + '\n'
  );
  fs.writeFileSync(
    path.join(dir, 'src', 'index.ts'),
    `import { defineErpModule } from '@momken/sdk';\n\nexport const ${code.replace(/-/g, '_')}ModuleManifest = defineErpModule({\n  code: '${code}',\n  version: '1.0.0',\n  nameEn: '${code} Module',\n  nameAr: 'وحدة ${code}',\n  descriptionEn: 'Scaffolded Momken ERP vertical module',\n  descriptionAr: 'وحدة أعمال قياسية لمنصة ممكن',\n  category: 'vertical',\n  dependencies: ['base'],\n  permissions: [{ moduleCode: '${code}', actions: ['view', 'create', 'update', 'delete'] }],\n});\n`
  );
  console.log(`Scaffolded module at modules/${code}`);
}

function cmdDoctor() {
  const checks = [
    { name: 'Node.js >= 20', ok: Number(process.versions.node.split('.')[0]) >= 20 },
    { name: 'packages/kernel/src/index.ts', ok: fs.existsSync('packages/kernel/src/index.ts') },
    { name: 'packages/metadata/src/index.ts', ok: fs.existsSync('packages/metadata/src/index.ts') },
    { name: 'packages/security/src/index.ts', ok: fs.existsSync('packages/security/src/index.ts') },
    { name: 'packages/database/prisma/schema.prisma', ok: fs.existsSync('packages/database/prisma/schema.prisma') },
    { name: '.env.example', ok: fs.existsSync('.env.example') },
  ];
  for (const c of checks) {
    console.log(`[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}`);
  }
  if (checks.some((c) => !c.ok)) process.exit(1);
}

const [, , group, sub, arg] = process.argv;
if (group === 'module' && sub === 'validate') cmdValidateModules();
else if (group === 'module' && sub === 'create' && arg) cmdCreateModule(arg);
else if (group === 'doctor') cmdDoctor();
else {
  console.log('Momken ERP CLI\nCommands:\n  momken module validate\n  momken module create <name>\n  momken doctor');
}
