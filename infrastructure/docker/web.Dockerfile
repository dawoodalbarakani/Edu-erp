# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
COPY pnpm-workspace.yaml package.json tsconfig.base.json turbo.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN --mount=type=cache,target=/root/.local/share/pnpm/store NODE_OPTIONS=--max-old-space-size=512 pnpm install --no-frozen-lockfile --network-concurrency=2 --child-concurrency=1
RUN pnpm --filter @manara/web build

FROM nginx:1.27-alpine AS runner
RUN addgroup -S erp && adduser -S erp -G erp
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://localhost/ || exit 1
CMD ["nginx", "-g", "daemon off;"]
