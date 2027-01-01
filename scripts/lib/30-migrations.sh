#!/usr/bin/env bash
# 30-migrations: apply SQL migrations from SOURCE_DIR/supabase/migrations
set -Eeuo pipefail

MIG_SRC="${SOURCE_DIR}/supabase/migrations"
if [[ ! -d "$MIG_SRC" ]]; then
  echo "No migrations dir at $MIG_SRC — skipping."
  return 0 2>/dev/null || exit 0
fi

# Stage the new reference migration under the same name used by deploy-latest.
# Existing installations must already have the preceding Process B migrations.
REFERENCE_SOURCE="$SOURCE_DIR/drizzle/migrations/0019_existing_vendor_reference_copy.sql"
[[ -f "$REFERENCE_SOURCE" ]] || { echo "Missing Existing Vendor reference migration." >&2; exit 1; }
MIG_STAGE=$(mktemp -d /tmp/vms-reference-migrations.XXXXXX)
cp "$MIG_SRC/"*.sql "$MIG_STAGE/"
cp "$REFERENCE_SOURCE" "$MIG_STAGE/20261230130000_existing_vendor_reference_copy.sql"
CLARIFICATION_SOURCE="$SOURCE_DIR/drizzle/migrations/0020_retire_existing_vendor_clarification.sql"
[[ -f "$CLARIFICATION_SOURCE" ]] || { echo "Missing Existing Vendor clarification retirement migration." >&2; exit 1; }
cp "$CLARIFICATION_SOURCE" "$MIG_STAGE/20261230140000_retire_existing_vendor_clarification.sql"
YEAR_REFERENCE_SOURCE="$SOURCE_DIR/drizzle/migrations/0021_existing_vendor_year_references.sql"
[[ -f "$YEAR_REFERENCE_SOURCE" ]] || { echo "Missing Existing Vendor year reference migration." >&2; exit 1; }
cp "$YEAR_REFERENCE_SOURCE" "$MIG_STAGE/20270101090000_existing_vendor_year_references.sql"
MIG_SRC="$MIG_STAGE"

log "Applying SQL migrations from $MIG_SRC"

# Ensure tracking table
docker compose -f "$BACKEND_DIR/docker-compose.yml" exec -T db \
  psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS public._applied_migrations (
  filename text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
SQL

applied=0; skipped=0; failed=0
shopt -s nullglob
for f in $(ls -1 "$MIG_SRC"/*.sql 2>/dev/null | sort); do
  fname="$(basename "$f")"
  already=$(docker compose -f "$BACKEND_DIR/docker-compose.yml" exec -T db \
    psql -U postgres -d postgres -tAc \
    "SELECT 1 FROM public._applied_migrations WHERE filename='${fname}'" 2>/dev/null | tr -d '[:space:]')
  if [[ "$already" == "1" ]]; then
    skipped=$((skipped+1)); continue
  fi
  echo "  applying $fname"
  MIG_ARGS=()
  case "$fname" in
    20261230130000_existing_vendor_reference_copy.sql|20261230140000_retire_existing_vendor_clarification.sql|20270101090000_existing_vendor_year_references.sql) MIG_ARGS=(--single-transaction -f -) ;;
  esac
  if docker compose -f "$BACKEND_DIR/docker-compose.yml" exec -T db \
       psql -U postgres -d postgres -v ON_ERROR_STOP=1 "${MIG_ARGS[@]}" < "$f" >/dev/null; then
    docker compose -f "$BACKEND_DIR/docker-compose.yml" exec -T db \
      psql -U postgres -d postgres -c \
      "INSERT INTO public._applied_migrations(filename) VALUES ('${fname}') ON CONFLICT DO NOTHING" >/dev/null
    applied=$((applied+1))
  else
    echo "    FAILED: $fname"
    failed=$((failed+1))
  fi
done
rm -rf "$MIG_STAGE"
echo "Migrations: applied=$applied skipped=$skipped failed=$failed"
[[ $failed -eq 0 ]] || { echo "Stopping: migration failures."; exit 1; }

# PostgREST caches the database schema. Refresh it after every successful
# migration run so newly-created tables are immediately available via REST.
docker compose -f "$BACKEND_DIR/docker-compose.yml" exec -T db \
  psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c "NOTIFY pgrst, 'reload schema';" >/dev/null
echo "PostgREST schema cache reload requested."
