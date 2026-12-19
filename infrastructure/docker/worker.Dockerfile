FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @manara/database db:generate && pnpm --filter @manara/worker build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder --chown=erp:erp /app/node_modules ./node_modules
COPY --from=builder --chown=erp:erp /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=builder --chown=erp:erp /app/packages ./packages
COPY --from=builder --chown=erp:erp /app/apps/worker/dist ./apps/worker/dist
USER erp
CMD ["node", "--import", "tsx", "apps/worker/dist/apps/worker/src/main.js"]
