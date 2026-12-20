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
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder /app/pnpm-workspace.yaml /app/package.json ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/worker/package.json ./apps/worker/package.json
RUN pnpm install --prod --no-frozen-lockfile --filter @manara/worker... && pnpm --filter @manara/database db:generate
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist
RUN chown -R erp:erp /app
USER erp
CMD ["node", "apps/worker/dist/apps/worker/src/main.js"]
