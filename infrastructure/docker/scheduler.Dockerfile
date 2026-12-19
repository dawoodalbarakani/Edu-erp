FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/scheduler ./apps/scheduler
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @manara/scheduler build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder /app/pnpm-workspace.yaml /app/package.json ./
COPY --from=builder /app/apps/scheduler/package.json ./apps/scheduler/package.json
RUN pnpm install --prod --no-frozen-lockfile --filter @manara/scheduler...
COPY --from=builder /app/apps/scheduler/dist ./apps/scheduler/dist
RUN chown -R erp:erp /app
USER erp
CMD ["node", "apps/scheduler/dist/main.js"]
