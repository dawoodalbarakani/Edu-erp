import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const repoRoot = __dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@manara/ui': path.resolve(repoRoot, 'packages/ui/src'),
      '@manara/domain': path.resolve(repoRoot, 'packages/domain/src'),
      '@manara/core': path.resolve(repoRoot, 'packages/core/src'),
      '@manara/sis': path.resolve(repoRoot, 'packages/modules/sis/src'),
      '@manara/contracts': path.resolve(repoRoot, 'packages/contracts/src'),
      '@manara/api-client': path.resolve(repoRoot, 'packages/api-client/src'),
      '@momken/shared': path.resolve(repoRoot, 'packages/shared/src'),
      '@momken/metadata': path.resolve(repoRoot, 'packages/metadata/src'),
      '@momken/identity': path.resolve(repoRoot, 'packages/identity/src'),
      '@momken/security': path.resolve(repoRoot, 'packages/security/src'),
      '@momken/kernel': path.resolve(repoRoot, 'packages/kernel/src'),
      '@momken/configuration': path.resolve(repoRoot, 'packages/configuration/src'),
      '@momken/localization': path.resolve(repoRoot, 'packages/localization/src'),
      '@momken/audit': path.resolve(repoRoot, 'packages/audit/src'),
      '@momken/workflows': path.resolve(repoRoot, 'packages/workflows/src'),
      '@momken/documents': path.resolve(repoRoot, 'packages/documents/src'),
      '@momken/reporting': path.resolve(repoRoot, 'packages/reporting/src'),
      '@momken/messaging': path.resolve(repoRoot, 'packages/messaging/src'),
      '@momken/ui-platform': path.resolve(repoRoot, 'packages/ui-platform/src'),
      '@momken/sdk': path.resolve(repoRoot, 'packages/sdk/src'),
      '@momken/module-base': path.resolve(repoRoot, 'modules/base/src'),
      '@momken/module-party': path.resolve(repoRoot, 'modules/party/src'),
      '@momken/module-school': path.resolve(repoRoot, 'modules/school/src'),
      '@momken/module-inventory': path.resolve(repoRoot, 'modules/inventory/src'),
      '@/components/ui/primitives': path.resolve(repoRoot, 'packages/ui/src/components/primitives.tsx'),
      '@/lib/utils': path.resolve(repoRoot, 'packages/ui/src/utils.ts'),
      '@/lib/erp': path.resolve(repoRoot, 'packages/domain/src'),
      '@': path.resolve(repoRoot, 'apps/web/src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./apps/web/src/test/setup.ts'],
    include: ['apps/web/src/**/*.test.{ts,tsx}'],
    exclude: ['**/*.node.test.ts'],
    css: true,
  },
});
