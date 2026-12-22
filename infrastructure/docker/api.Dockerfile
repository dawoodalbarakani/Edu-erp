# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json turbo.json ./
COPY packages ./packages
COPY modules ./modules
COPY apps/api ./apps/api
RUN --mount=type=cache,target=/root/.local/share/pnpm/store NODE_OPTIONS=--max-old-space-size=1024 pnpm install --no-frozen-lockfile --network-concurrency=2
RUN pnpm --filter @manara/database db:generate
RUN pnpm --filter @manara/database build
RUN pnpm --filter @manara/database exec node -e "const client = require('@prisma/client'); if (typeof client.PrismaClient !== 'function') throw new Error('Prisma Client generation verification failed')"
RUN pnpm --filter @manara/api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder --chown=erp:erp /app/node_modules ./node_modules
COPY --from=builder --chown=erp:erp /app/packages ./packages
COPY --from=builder --chown=erp:erp /app/modules ./modules
COPY --from=builder --chown=erp:erp /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=erp:erp /app/apps/api/dist ./apps/api/dist
USER erp
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s CMD wget -q -O /dev/null http://127.0.0.1:4000/api/v1/health/ready || exit 1
CMD ["node", "--import", "tsx", "apps/api/dist/apps/api/src/main.js"]
