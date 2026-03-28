# --------------------------------------------------------
# 1. Base Image with pnpm
# --------------------------------------------------------
FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable pnpm
# Required for turbo to run properly on alpine
RUN apk add --no-cache libc6-compat openssl
RUN apk update

# --------------------------------------------------------
# 2. Prune Workspace
# --------------------------------------------------------
FROM base AS builder
WORKDIR /app
RUN npm install -g turbo
COPY . .
# This extracts ONLY the code/packages needed for the 'api' app
RUN turbo prune api --docker

# --------------------------------------------------------
# 3. Install Dependencies & Build
# --------------------------------------------------------
FROM base AS installer
WORKDIR /app

COPY .gitignore .gitignore
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile --ignore-scripts

# Now copy the pruned source code
COPY --from=builder /app/out/full/ .

# 👉 ADD THIS NEW LINE: Generate the Prisma client now that the schema is copied
RUN pnpm --filter @repo/database exec prisma generate --config ./prisma.config.ts

# Build the app
RUN pnpm turbo run build --filter=api...

# --------------------------------------------------------
# 4. Production Runner
# --------------------------------------------------------
FROM base AS runner
WORKDIR /app

# Run as a non-root user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs
USER nestjs

# Copy only the necessary files from the installer stage
COPY --from=installer --chown=nestjs:nodejs /app .

# Expose the port your NestJS app uses (default 3000)
EXPOSE 3000

# Start the application
CMD ["node", "apps/api/dist/main.js"]