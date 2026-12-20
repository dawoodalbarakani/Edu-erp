# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/scheduler ./apps/scheduler
RUN --mount=type=cache,target=/root/.local/share/pnpm/store NODE_OPTIONS=--max-old-space-size=512 pnpm install --no-frozen-lockfile --network-concurrency=2 --child-concurrency=1
RUN pnpm --filter @manara/scheduler build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder --chown=erp:erp /app/node_modules ./node_modules
COPY --from=builder --chown=erp:erp /app/apps/scheduler/node_modules ./apps/scheduler/node_modules
COPY --from=builder --chown=erp:erp /app/apps/scheduler/dist ./apps/scheduler/dist
USER erp
CMD ["node", "--import", "tsx", "apps/scheduler/dist/main.js"]
