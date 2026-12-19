import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  {
    ignores: [
      "dist/**/*",
      "apps/*/dist/**/*",
      ".next/**/*",
      "node_modules/**/*",
      "packages/database/prisma/**/*",
    ],
  },
  ...next,
  {
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
]);
