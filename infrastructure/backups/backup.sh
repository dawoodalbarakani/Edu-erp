#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
if ! [[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || (( RETENTION_DAYS < 1 )); then
  echo "RETENTION_DAYS must be a positive integer" >&2
  exit 1
fi

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$BACKUP_DIR/manara_erp_${TIMESTAMP}.dump"
TMP_FILE="$FILE.tmp.$$"
TMP_CHECKSUM="$FILE.sha256.tmp.$$"
trap 'rm -f "$TMP_FILE" "$TMP_CHECKSUM"' EXIT

pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > "$TMP_FILE"
test -s "$TMP_FILE"
pg_restore --list "$TMP_FILE" >/dev/null
sha256sum "$TMP_FILE" | awk -v file="$FILE" '{ print $1 "  " file }' > "$TMP_CHECKSUM"

mv "$TMP_FILE" "$FILE"
mv "$TMP_CHECKSUM" "$FILE.sha256"
find "$BACKUP_DIR" -type f -name "manara_erp_*.dump*" -mtime +"$RETENTION_DAYS" -delete
echo "Backup created and archive-verified: $FILE"
