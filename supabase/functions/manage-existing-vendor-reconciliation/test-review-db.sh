#!/usr/bin/env bash
# Isolated local PostgreSQL test; deliberately never uses Cloud connection environment.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
TMP=$(mktemp -d /tmp/existing-vendor-review-db.XXXXXX)
PORT=55439
INITDB=$(command -v initdb); PGCTL=$(command -v pg_ctl); PSQL=$(command -v psql)
cleanup() { runuser -u nobody -- "$PGCTL" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
chown nobody "$TMP"
runuser -u nobody -- "$INITDB" -D "$TMP/data" -A trust -U nobody > "$TMP/init.log"
runuser -u nobody -- "$PGCTL" -D "$TMP/data" -l "$TMP/server.log" -o "-F -k $TMP -p $PORT -h ''" start
PG=("$PSQL" -X -v ON_ERROR_STOP=1 -h "$TMP" -p "$PORT" -U nobody -d postgres)
"${PG[@]}" -f "$ROOT/supabase/functions/manage-existing-vendor-reconciliation/review.sql.fixture.sql" >/dev/null
python3 - "$ROOT" "$TMP/original-reference.sql" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]+'/supabase/migrations/20260713115706_e6f4f7c5-59d7-4cbf-9fb6-6549424cfbc3.sql').read_text()
a=s.index('CREATE OR REPLACE FUNCTION public.assign_vendor_reference_number()');b=s.index('$function$;',a)+len('$function$;')
Path(sys.argv[2]).write_text(s[a:b]+"\nCREATE TRIGGER new_reference BEFORE INSERT OR UPDATE ON vendors FOR EACH ROW EXECUTE FUNCTION assign_vendor_reference_number();")
PY
"${PG[@]}" -f "$TMP/original-reference.sql" >/dev/null
"${PG[@]}" -f "$ROOT/drizzle/migrations/0015_existing_vendor_simple_review_and_references.sql" >/dev/null
"${PG[@]}" -f "$ROOT/drizzle/migrations/0016_existing_vendor_review_list_access.sql" >/dev/null
"${PG[@]}" -f "$ROOT/drizzle/migrations/0017_existing_vendor_field_acknowledgement_completion.sql" >/dev/null
"${PG[@]}" -f "$ROOT/drizzle/migrations/0018_fix_existing_vendor_comparison_paths.sql" >/dev/null
"${PG[@]}" -f "$ROOT/drizzle/migrations/0019_existing_vendor_reference_copy.sql" >/dev/null
"${PG[@]}" -f "$ROOT/supabase/functions/manage-existing-vendor-reconciliation/review.sql.test.sql"
"${PG[@]}" -f "$ROOT/supabase/functions/manage-existing-vendor-reconciliation/reference.sql.test.sql"
"${PG[@]}" -f "$ROOT/supabase/functions/manage-existing-vendor-reconciliation/clarification.sql.test.sql"
"${PG[@]}" -f "$ROOT/supabase/functions/manage-existing-vendor-reconciliation/year-reference.sql.test.sql"
# Two concurrent transactions must allocate different identifiers.
"${PG[@]}" -c "INSERT INTO existing_vendor_revalidations(submitted_at) SELECT now() FROM generate_series(1,20)" > "$TMP/one.log" & ONE=$!
"${PG[@]}" -c "INSERT INTO existing_vendor_revalidations(submitted_at) SELECT now() FROM generate_series(1,20)" > "$TMP/two.log" & TWO=$!
wait "$ONE"; wait "$TWO"
"${PG[@]}" -c "SELECT test_assert((SELECT count(*)=count(DISTINCT reference_number) FROM existing_vendor_revalidations WHERE reference_number IS NOT NULL),'concurrent references unique'); SELECT test_assert((SELECT bool_and(existing_vendor_ref_number=reference_number) FROM existing_vendor_revalidations WHERE submitted_at IS NOT NULL),'concurrent reference copies identical'); SELECT 'Concurrent allocation passed' AS result;"
