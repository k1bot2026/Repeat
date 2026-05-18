# syntax=docker/dockerfile:1
#
# Repeat web — production Docker image
#
# Build context: monorepo ROOT (not apps/web/).
# This is required because next.config.ts resolves @templates to ../../templates/,
# which is outside apps/web/. The build context must include both directories.
#
# Build command (from monorepo root):
#   docker build -f apps/web/Dockerfile .
#
# Target architecture: linux/amd64 (Hetzner CX32).
# Multi-arch builds are NOT configured — we deploy to a single amd64 host.
# If you need arm64 (Apple Silicon) builds, add --platform linux/amd64 to build.
#
# Final image size target: <250 MB

# ─── Stage 1: deps ──────────────────────────────────────────────────────────
# Install production + dev dependencies with pnpm's content-addressable store
# mounted as a cache to speed up rebuilds.
FROM node:20-alpine AS deps

RUN apk add --no-cache libc6-compat

# Enable corepack so we use the repo's pnpm version
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace manifests first — these change infrequently, so Docker
# caches this layer and skips reinstall unless lockfile changes.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/
# packages/ may not exist in all checkouts — copy if present
COPY packages/ ./packages/

# Install all deps (including devDeps — needed for Next.js build)
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ─── Stage 2: builder ───────────────────────────────────────────────────────
# Run `next build` to produce .next/standalone + .next/static
FROM node:20-alpine AS builder

RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy installed deps from stage 1
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules

# Copy full source (monorepo root — needed for @templates alias)
COPY . .

# Build env vars: only NEXT_PUBLIC_* and NEXT_PHASE are needed at build time.
# Server secrets are injected at RUNTIME via docker-compose env_file, not here.
# APP_VERSION and APP_COMMIT are injected by the CI/deploy pipeline.
ARG NEXT_PUBLIC_APP_URL
ARG APP_VERSION=dev
ARG APP_COMMIT=unknown

ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV APP_VERSION=${APP_VERSION}
ENV APP_COMMIT=${APP_COMMIT}
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /app/apps/web

# Build Next.js standalone output
RUN pnpm build

# ─── Stage 3: runner ────────────────────────────────────────────────────────
# Minimal runtime image: only standalone bundle + static assets.
# No source, no devDeps, no pnpm.
FROM node:20-alpine AS runner

RUN apk add --no-cache libc6-compat

# Security: run as non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 nextjs

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Copy standalone server (includes its own node_modules subset)
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./

# Copy static files (CSS, JS chunks, images) to the location Next.js expects
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

# Copy public assets
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs

EXPOSE 3000

# Liveness probe used by Docker Compose and Uptime Kuma.
# No DB call — pure process liveness.
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD wget -qO- http://localhost:3000/api/health || exit 1

# next.config.ts output:standalone produces server.js at the standalone root
CMD ["node", "apps/web/server.js"]
