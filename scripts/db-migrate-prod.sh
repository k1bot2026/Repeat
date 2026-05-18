#!/usr/bin/env bash
# db-migrate-prod.sh — run Drizzle migrations against the production database.
#
# Approach: run migrations INSIDE the web container using `docker exec`.
# Rationale: the web container already has all the migration files, the Drizzle
# client, and the DATABASE_URL injected — no extra image or SSH tunnel needed.
# Drizzle's migrator is idempotent: re-runs apply only pending migrations.
#
# Usage:
#   ./scripts/db-migrate-prod.sh <vps-ip-or-hostname>
#
# Examples:
#   ./scripts/db-migrate-prod.sh 65.21.200.100
#   ./scripts/db-migrate-prod.sh myserver.example.com
#
# Prerequisites:
#   - SSH access to VPS
#   - Web container is running: `docker ps | grep web`
#   - .env.production has a valid DATABASE_URL

set -euo pipefail

# ─── Arguments ─────────────────────────────────────────────────────────────
DEPLOY_HOST="${1:-}"

if [[ -z "${DEPLOY_HOST}" ]]; then
    echo "ERROR: VPS hostname or IP is required."
    echo "Usage: $0 <vps-ip-or-hostname>"
    exit 1
fi

# ─── Config ────────────────────────────────────────────────────────────────
DEPLOY_DIR="/opt/repeat"
COMPOSE_FILE="docker-compose.production.yml"
SSH_USER="${DEPLOY_SSH_USER:-root}"
SSH_OPTS="-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15"

if [[ -n "${DEPLOY_SSH_KEY:-}" ]]; then
    SSH_OPTS="${SSH_OPTS} -i ${DEPLOY_SSH_KEY}"
fi

SSH_CMD="ssh ${SSH_OPTS} ${SSH_USER}@${DEPLOY_HOST}"

echo "==> Running database migrations on ${DEPLOY_HOST}..."

# ─── Pre-flight: check DATABASE_URL is set ─────────────────────────────────
DB_URL_SET=$(${SSH_CMD} "grep -c '^DATABASE_URL=' ${DEPLOY_DIR}/.env.production || echo 0")

if [[ "${DB_URL_SET}" -eq 0 ]]; then
    echo "ERROR: DATABASE_URL is not set in /opt/repeat/.env.production"
    echo "Please configure .env.production before running migrations."
    exit 1
fi

# ─── Pre-flight: check web container is running ────────────────────────────
WEB_RUNNING=$(${SSH_CMD} "docker compose -f ${DEPLOY_DIR}/${COMPOSE_FILE} --env-file ${DEPLOY_DIR}/.env.production ps -q web 2>/dev/null | head -1 || echo ''")

if [[ -z "${WEB_RUNNING}" ]]; then
    echo "ERROR: The web container is not running."
    echo "Start it first: ssh ${SSH_USER}@${DEPLOY_HOST} 'cd ${DEPLOY_DIR} && docker compose -f ${COMPOSE_FILE} --env-file .env.production up -d'"
    exit 1
fi

# ─── Run migrations ────────────────────────────────────────────────────────
echo "==> Executing: pnpm db:migrate inside web container..."
echo "    (Drizzle applies only pending migrations — safe to re-run)"

${SSH_CMD} "
    cd ${DEPLOY_DIR}
    docker compose -f ${COMPOSE_FILE} --env-file .env.production exec -T web \
        node --experimental-vm-modules node_modules/.bin/tsx apps/web/scripts/migrate.ts
"

MIGRATE_EXIT=$?

if [[ "${MIGRATE_EXIT}" -eq 0 ]]; then
    echo ""
    echo "==> Migrations complete."
else
    echo ""
    echo "ERROR: Migration failed (exit ${MIGRATE_EXIT})."
    echo "Check logs: ssh ${SSH_USER}@${DEPLOY_HOST} 'docker compose -f ${DEPLOY_DIR}/${COMPOSE_FILE} logs web --tail 100'"
    exit "${MIGRATE_EXIT}"
fi
