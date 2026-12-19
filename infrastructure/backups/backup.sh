#!/usr/bin/env bash
set -euo pipefail
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

FILE="$BACKUP_DIR/manara_erp_${TIMESTAMP}.dump"
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > "$FILE"
sha256sum "$FILE" > "$FILE.sha256"
find "$BACKUP_DIR" -name "manara_erp_*.dump*" -mtime +"$RETENTION_DAYS" -delete
echo "Backup created: $FILE"
