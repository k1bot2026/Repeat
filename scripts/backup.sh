#!/bin/bash
# Daily backup script for Repeat
# Set up via cron: 0 3 * * * /opt/repeat/scripts/backup.sh
set -euo pipefail

BACKUP_DIR="/var/backups/repeat"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
RETENTION_DAYS=30

mkdir -p "$BACKUP_DIR"

echo "=== Repeat backup started at $TIMESTAMP ==="

# 1. Postgres backup (both databases)
docker compose -f /opt/repeat/infrastructure/docker/docker-compose.yml exec -T postgres \
    pg_dumpall -U repeat | gzip > "$BACKUP_DIR/postgres-$TIMESTAMP.sql.gz"

echo "Postgres backup created"

# 2. n8n data volume backup
docker run --rm \
    -v repeat_n8n-data:/data:ro \
    -v "$BACKUP_DIR:/backup" \
    alpine tar czf "/backup/n8n-data-$TIMESTAMP.tar.gz" -C /data .

echo "n8n data backup created"

# 3. Push to Hetzner Storage Box via rclone (if configured)
if command -v rclone &> /dev/null && rclone listremotes | grep -q storagebox; then
    rclone copy "$BACKUP_DIR" storagebox:repeat-backups/ \
        --include "*-$TIMESTAMP.*"
    echo "Pushed to Storage Box"
fi

# 4. Prune local backups older than retention period
find "$BACKUP_DIR" -type f -name "*.gz" -mtime +$RETENTION_DAYS -delete
echo "Pruned backups older than $RETENTION_DAYS days"

echo "=== Backup completed at $(date +%H:%M:%S) ==="
