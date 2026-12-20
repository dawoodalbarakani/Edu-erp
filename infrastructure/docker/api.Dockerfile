FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json turbo.json ./
COPY packages ./packages
COPY modules ./modules
COPY apps/api ./apps/api
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @manara/database db:generate && pnpm --filter @manara/api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder /app/pnpm-workspace.yaml /app/package.json ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/modules ./modules
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
RUN pnpm install --prod --no-frozen-lockfile --filter @manara/api... && pnpm --filter @manara/database db:generate
COPY --from=builder /app/apps/api/dist ./apps/api/dist
RUN chown -R erp:erp /app
USER erp
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q -O /dev/null http://localhost:4000/api/v1/health || exit 1
CMD ["node", "apps/api/dist/apps/api/src/main.js"]
