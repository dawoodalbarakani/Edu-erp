import { z } from 'zod';
import type { ErpModuleManifest } from '@momken/kernel';

const moduleManifestSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9._-]{1,60}$/),
  version: z.string().regex(/^\d+\.\d+\.\d+/),
  nameEn: z.string().min(2),
  nameAr: z.string().min(2),
  descriptionEn: z.string().min(2),
  descriptionAr: z.string().min(2),
  category: z.enum(['kernel', 'foundation', 'vertical', 'integration']),
  isCoreLocked: z.boolean().optional(),
  dependencies: z.array(z.string()),
});

export function defineErpModule(manifest: ErpModuleManifest): ErpModuleManifest {
  moduleManifestSchema.parse(manifest);
  return manifest;
}
