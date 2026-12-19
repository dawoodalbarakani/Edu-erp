FROM node:22-alpine

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /workspace
COPY . .
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @edu-erp/database prisma:generate
RUN pnpm --filter @edu-erp/api build

ENV NODE_ENV=production
EXPOSE 4000
CMD ["pnpm", "--filter", "@edu-erp/api", "start"]
