#!/usr/bin/env bash
set -euo pipefail
DUMP_FILE="${1:?Usage: restore.sh <backup.dump>}"
if [ -f "${DUMP_FILE}.sha256" ]; then
  sha256sum -c "${DUMP_FILE}.sha256"
fi
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" "$DUMP_FILE"
echo "Restore completed from: $DUMP_FILE"
