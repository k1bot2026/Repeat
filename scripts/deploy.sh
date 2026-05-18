#!/usr/bin/env bash
# deploy.sh — deploy a new version of the Repeat web app to the production VPS.
#
# Image transport: docker save | ssh docker load (registry-less)
# Rationale: PoC simplicity. No registry to set up, no auth to configure.
# Post-PoC: switch to GHCR (ghcr.io/<org>/repeat-web:<sha>), which is
# already prefigured in docker-compose.production.yml via WEB_IMAGE.
#
# Usage:
#   ./scripts/deploy.sh <vps-ip-or-hostname> [git-sha]
#
# Examples:
#   ./scripts/deploy.sh 65.21.200.100
#   ./scripts/deploy.sh 65.21.200.100 a1b2c3d
#
# Prerequisites:
#   - Docker installed locally
#   - SSH access to VPS (key-based auth, no password)
#   - /opt/repeat/.env.production on the VPS (from .env.production.example)
#   - docker-compose.production.yml + caddy/Caddyfile already on the VPS
#
# The script does NOT run database migrations.
# Run scripts/db-migrate-prod.sh separately after deploy if needed.

set -euo pipefail

# ─── Arguments ─────────────────────────────────────────────────────────────
DEPLOY_HOST="${1:-}"
GIT_SHA="${2:-$(git rev-parse --short HEAD 2>/dev/null || echo 'unknown')}"

if [[ -z "${DEPLOY_HOST}" ]]; then
    echo "ERROR: VPS hostname or IP is required."
    echo "Usage: $0 <vps-ip-or-hostname> [git-sha]"
    exit 1
fi

# ─── Config ────────────────────────────────────────────────────────────────
IMAGE_NAME="repeat-web"
IMAGE_TAG="${GIT_SHA}"
IMAGE_REF="${IMAGE_NAME}:${IMAGE_TAG}"
COMPOSE_FILE="docker-compose.production.yml"
DEPLOY_DIR="/opt/repeat"
SSH_USER="${DEPLOY_SSH_USER:-root}"
SSH_OPTS="-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15"

# If DEPLOY_SSH_KEY is set (e.g. in GitHub Actions), use it
if [[ -n "${DEPLOY_SSH_KEY:-}" ]]; then
    SSH_OPTS="${SSH_OPTS} -i ${DEPLOY_SSH_KEY}"
fi

SSH_CMD="ssh ${SSH_OPTS} ${SSH_USER}@${DEPLOY_HOST}"

echo "==> Deploying Repeat to ${DEPLOY_HOST}"
echo "    Image:  ${IMAGE_REF}"
echo "    Commit: ${GIT_SHA}"
echo ""

# ─── Step 1: Build the Docker image locally ────────────────────────────────
echo "==> [1/5] Building Docker image ${IMAGE_REF}..."
echo "    Build context: monorepo root"
echo "    Dockerfile: apps/web/Dockerfile"

# Determine the monorepo root (works from any subdirectory)
REPO_ROOT="$(git rev-parse --show-toplevel)"

NEXT_PUBLIC_APP_URL="$($SSH_CMD "grep '^NEXT_PUBLIC_APP_URL=' ${DEPLOY_DIR}/.env.production 2>/dev/null | cut -d= -f2-" || echo "")"
if [[ -z "${NEXT_PUBLIC_APP_URL}" ]]; then
    # Fall back to reading DOMAIN and constructing the URL
    DOMAIN_VAL="$($SSH_CMD "grep '^DOMAIN=' ${DEPLOY_DIR}/.env.production 2>/dev/null | cut -d= -f2-" || echo "")"
    NEXT_PUBLIC_APP_URL="https://${DOMAIN_VAL}"
fi

docker build \
    --file apps/web/Dockerfile \
    --tag "${IMAGE_REF}" \
    --build-arg NEXT_PUBLIC_APP_URL="${NEXT_PUBLIC_APP_URL}" \
    --build-arg APP_VERSION="${GIT_SHA}" \
    --build-arg APP_COMMIT="${GIT_SHA}" \
    --platform linux/amd64 \
    "${REPO_ROOT}"

echo "    Build complete."

# ─── Step 2: Transfer image to VPS via docker save | ssh docker load ───────
echo "==> [2/5] Transferring image to ${DEPLOY_HOST}..."
echo "    (This may take a minute — transferring Docker layers over SSH)"

docker save "${IMAGE_REF}" | \
    ${SSH_CMD} "docker load"

echo "    Transfer complete."

# ─── Step 3: Update WEB_IMAGE in .env.production on the VPS ───────────────
echo "==> [3/5] Updating WEB_IMAGE in .env.production..."

${SSH_CMD} "
    cd ${DEPLOY_DIR}
    if grep -q '^WEB_IMAGE=' .env.production; then
        sed -i 's|^WEB_IMAGE=.*|WEB_IMAGE=${IMAGE_REF}|' .env.production
    else
        echo 'WEB_IMAGE=${IMAGE_REF}' >> .env.production
    fi
    # Also update APP_VERSION and APP_COMMIT
    sed -i 's|^APP_VERSION=.*|APP_VERSION=${GIT_SHA}|' .env.production || echo 'APP_VERSION=${GIT_SHA}' >> .env.production
    sed -i 's|^APP_COMMIT=.*|APP_COMMIT=${GIT_SHA}|' .env.production || echo 'APP_COMMIT=${GIT_SHA}' >> .env.production
"

echo "    WEB_IMAGE set to: ${IMAGE_REF}"

# ─── Step 4: Rolling restart of the web service ────────────────────────────
echo "==> [4/5] Restarting web service..."

${SSH_CMD} "
    cd ${DEPLOY_DIR}
    docker compose -f ${COMPOSE_FILE} --env-file .env.production up -d web
"

echo "    Web service restarted."

# ─── Step 5: Health check ──────────────────────────────────────────────────
echo "==> [5/5] Verifying health..."

# Wait up to 60s for the health endpoint to respond
MAX_WAIT=60
ELAPSED=0
HEALTH_URL="https://${NEXT_PUBLIC_APP_URL#https://}/api/health"

# Strip protocol if NEXT_PUBLIC_APP_URL includes it
DOMAIN_ONLY="${NEXT_PUBLIC_APP_URL#https://}"
DOMAIN_ONLY="${DOMAIN_ONLY#http://}"
HEALTH_URL="https://${DOMAIN_ONLY}/api/health"

echo "    Checking: ${HEALTH_URL}"

while true; do
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "${HEALTH_URL}" 2>/dev/null || echo "000")

    if [[ "${HTTP_STATUS}" == "200" ]]; then
        echo ""
        echo "==> Deploy complete. Health check: 200 OK"
        echo "    Deployed: ${IMAGE_REF}"
        echo ""
        echo "Note: If schema changes were made, run:"
        echo "  ./scripts/db-migrate-prod.sh ${DEPLOY_HOST}"
        echo ""
        echo "Note: If Caddyfile was changed, reload Caddy:"
        echo "  ssh ${SSH_USER}@${DEPLOY_HOST} 'docker exec repeat-caddy-1 caddy reload --config /etc/caddy/Caddyfile'"
        break
    fi

    if [[ "${ELAPSED}" -ge "${MAX_WAIT}" ]]; then
        echo ""
        echo "ERROR: Health check failed after ${MAX_WAIT}s. Last HTTP status: ${HTTP_STATUS}"
        echo "Debug: ssh ${SSH_USER}@${DEPLOY_HOST} 'docker compose -f ${DEPLOY_DIR}/${COMPOSE_FILE} logs web --tail 50'"
        exit 1
    fi

    echo "    HTTP ${HTTP_STATUS} — waiting... (${ELAPSED}/${MAX_WAIT}s)"
    sleep 5
    ELAPSED=$((ELAPSED + 5))
done
