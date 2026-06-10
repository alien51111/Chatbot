# --------------------------------------------------------
# 1. Base Image with pnpm
# --------------------------------------------------------
FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable pnpm
RUN apk add --no-cache libc6-compat
RUN apk update

# --------------------------------------------------------
# 2. Prune Workspace for Web
# --------------------------------------------------------
FROM base AS builder
WORKDIR /app
RUN npm install -g turbo
COPY . .
# Prune specifically for the Next.js 'web' app
RUN turbo prune web --docker

# --------------------------------------------------------
# 3. Install Dependencies & Build
# --------------------------------------------------------
FROM base AS installer
WORKDIR /app

COPY .gitignore .gitignore
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=builder /app/out/full/ .
# NOTE: If your Next.js app needs environment variables during the BUILD 
# (e.g., NEXT_PUBLIC_API_URL), you must pass them as ARG and ENV here.
RUN pnpm turbo run build --filter=web...

# --------------------------------------------------------
# 4. Production Runner
# --------------------------------------------------------
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

# Run as a non-root user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
USER nextjs

# The standalone build creates a monorepo-like structure inside the folder.
# We copy it into the root of /app
COPY --from=installer --chown=nextjs:nodejs /app/apps/web/.next/standalone ./

# Standalone mode does NOT copy static files or the public folder, 
# so we must copy them manually to the correct paths.
COPY --from=installer --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=installer --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Execute the standalone server. Note the path includes apps/web!
CMD ["node", "apps/web/server.js"]
# After COPY --from=builder /app/out/full/ .
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
RUN pnpm turbo run build --filter=web...