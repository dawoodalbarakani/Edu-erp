#!/usr/bin/env bash
set -euo pipefail
DUMP_FILE="${1:?Usage: verify-backup.sh <backup.dump>}"
if [[ ! -s "$DUMP_FILE" ]]; then
  echo "Backup file is missing or empty: $DUMP_FILE" >&2
  exit 1
fi
if [[ ! -f "${DUMP_FILE}.sha256" ]]; then
  echo "Backup checksum file is required: ${DUMP_FILE}.sha256" >&2
  exit 1
fi
sha256sum -c "${DUMP_FILE}.sha256"
pg_restore --list "$DUMP_FILE" >/dev/null
echo "Backup checksum and archive verified: $DUMP_FILE"
