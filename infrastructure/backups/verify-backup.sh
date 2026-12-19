#!/usr/bin/env bash
set -euo pipefail
DUMP_FILE="${1:?Usage: verify-backup.sh <backup.dump>}"
if [ -f "${DUMP_FILE}.sha256" ]; then
  sha256sum -c "${DUMP_FILE}.sha256"
fi
pg_restore --list "$DUMP_FILE" >/dev/null
echo "Backup archive verified: $DUMP_FILE"
