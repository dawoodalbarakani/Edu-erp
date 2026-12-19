import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const repoRoot = path.resolve(__dirname, '../..');

export default defineConfig({
  root: __dirname,
  publicDir: path.resolve(__dirname, 'public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@manara/ui': path.resolve(repoRoot, 'packages/ui/src'),
      '@manara/domain': path.resolve(repoRoot, 'packages/domain/src'),
      '@manara/contracts': path.resolve(repoRoot, 'packages/contracts/src'),
      '@manara/api-client': path.resolve(repoRoot, 'packages/api-client/src'),
      '@/components/ui/primitives': path.resolve(repoRoot, 'packages/ui/src/components/primitives.tsx'),
      '@/lib/utils': path.resolve(repoRoot, 'packages/ui/src/utils.ts'),
      '@/lib/erp': path.resolve(repoRoot, 'packages/domain/src'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
  },
});
