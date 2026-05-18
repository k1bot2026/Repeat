#!/usr/bin/env bash
# postgres-init.sh — run once by the postgres entrypoint on first start.
#
# Creates the n8n database (the app DB is already created by POSTGRES_DB).
# POSTGRES_USER and POSTGRES_DB_N8N come from the compose env_file.
#
# This script is idempotent: IF NOT EXISTS ensures re-runs don't error.
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    SELECT 'CREATE DATABASE ${POSTGRES_DB_N8N}'
    WHERE NOT EXISTS (
        SELECT FROM pg_database WHERE datname = '${POSTGRES_DB_N8N}'
    )\gexec

    GRANT ALL PRIVILEGES ON DATABASE ${POSTGRES_DB_N8N} TO ${POSTGRES_USER};
EOSQL

echo "postgres-init: database '${POSTGRES_DB_N8N}' ready."
