# --------------------------------------------------------
# 1. Base image with pnpm
# --------------------------------------------------------
FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable pnpm
RUN apk add --no-cache libc6-compat openssl
RUN apk update

# --------------------------------------------------------
# 2. Prune monorepo workspace to the api package
# --------------------------------------------------------
FROM base AS builder
WORKDIR /app
RUN npm install -g turbo
COPY . .
RUN turbo prune api --docker

# --------------------------------------------------------
# 3. Install dependencies (including dev for build)
# --------------------------------------------------------
FROM base AS installer
WORKDIR /app

COPY .gitignore .gitignore
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile --filter=api...

COPY --from=builder /app/out/full/ .
RUN pnpm --filter api build

# --------------------------------------------------------
# 4. Production dependencies only
# --------------------------------------------------------
FROM base AS prod-deps
WORKDIR /app
COPY .gitignore .gitignore
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile --prod --filter=api...

# --------------------------------------------------------
# 5. Production runner
# --------------------------------------------------------
FROM base AS runner
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 api
USER api

COPY --from=prod-deps --chown=api:nodejs /app .
COPY --from=installer --chown=api:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=installer --chown=api:nodejs /app/apps/api/package.json ./apps/api/package.json

WORKDIR /app/apps/api
EXPOSE 3000
ENV NODE_ENV=production

CMD ["node", "dist/main.js"]
