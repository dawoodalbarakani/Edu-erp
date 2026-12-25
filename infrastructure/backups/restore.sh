#!/usr/bin/env bash
set -euo pipefail
DUMP_FILE="${1:?Usage: restore.sh <backup.dump>}"
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${RESTORE_TARGET:?Set RESTORE_TARGET to the exact target database name}"
: "${RESTORE_CONFIRMATION:?Set RESTORE_CONFIRMATION=RESTORE:<target database> to proceed}"

EXPECTED_CONFIRMATION="RESTORE:${RESTORE_TARGET}"
if [[ "$RESTORE_CONFIRMATION" != "$EXPECTED_CONFIRMATION" ]]; then
  echo "Restore confirmation did not match the requested target" >&2
  exit 1
fi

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

ACTUAL_DATABASE="$(psql "$DATABASE_URL" -Atqc 'SELECT current_database()')"
if [[ "$ACTUAL_DATABASE" != "$RESTORE_TARGET" ]]; then
  echo "Refusing restore: DATABASE_URL targets '$ACTUAL_DATABASE', not '$RESTORE_TARGET'" >&2
  exit 1
fi

echo "Restoring backup into explicitly confirmed database: $ACTUAL_DATABASE"
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" "$DUMP_FILE"
echo "Restore completed from: $DUMP_FILE"
