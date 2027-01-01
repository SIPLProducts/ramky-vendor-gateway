#!/usr/bin/env bash
# =============================================================================
# VMS — Self-hosted: sync latest code from a checked-out repo into the running
# server, apply any new migrations, redeploy edge functions, redeploy the
# frontend bundle, reload PostgREST, and reload nginx.
#
# Run from the directory that contains the latest repo (where supabase/,
# middleware/, src/, package.json live), OR set SOURCE_DIR=/path/to/repo.
#
#   cd /path/to/checked-out-repo
#   sudo bash scripts/selfhost/deploy-latest.sh
#
# Flags:
#   --skip-build       reuse existing dist/ (don't run npm run build)
#   --skip-migrations  don't copy/apply new migrations
#   --skip-functions   don't sync edge functions
#   --skip-frontend    don't redeploy dist/ to nginx root
# =============================================================================
set -Eeuo pipefail

APP_ROOT="${APP_ROOT:-/opt/Ramky_Applications/DEV/VMS}"
BACKEND_DIR="${BACKEND_DIR:-$APP_ROOT/backend}"
FRONTEND_DIR="${FRONTEND_DIR:-$APP_ROOT/frontend}"
MIG_DIR="${MIG_DIR:-$BACKEND_DIR/migrations}"
FN_DST="${FN_DST:-$BACKEND_DIR/volumes/functions}"
SOURCE_DIR="${SOURCE_DIR:-$(pwd)}"
COMPOSE_FILE="$BACKEND_DIR/docker-compose.yml"
ENV_FILE="$BACKEND_DIR/.env"

SKIP_BUILD=0; SKIP_MIG=0; SKIP_FN=0; SKIP_FE=0
for a in "$@"; do
  case "$a" in
    --skip-build)      SKIP_BUILD=1 ;;
    --skip-migrations) SKIP_MIG=1 ;;
    --skip-functions)  SKIP_FN=1 ;;
    --skip-frontend)   SKIP_FE=1 ;;
    *) echo "Unknown flag: $a"; exit 2 ;;
  esac
done

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }
[[ -d "$SOURCE_DIR/supabase" ]] || { echo "SOURCE_DIR=$SOURCE_DIR has no supabase/ folder."; exit 1; }

set_backend_env() {
  local key="$1" val="$2" esc
  esc=$(printf '%s' "$val" | sed -e 's/[\/&]/\\&/g')
  if grep -qE "^${key}=" "$ENV_FILE"; then
    sed -i -E "s|^${key}=.*|${key}=${esc}|" "$ENV_FILE"
  else
    echo "${key}=${val}" >> "$ENV_FILE"
  fi
}

verify_auth_urls() {
  local expected_site="$1"
  local expected_api="${expected_site}/supabase"
  local expected_redirect="${expected_site}/reset-password"
  local active_site active_api active_redirect

  active_site=$(docker compose -f "$COMPOSE_FILE" exec -T auth sh -c 'printf %s "$GOTRUE_SITE_URL"')
  active_api=$(docker compose -f "$COMPOSE_FILE" exec -T auth sh -c 'printf %s "$API_EXTERNAL_URL"')
  active_redirect=$(docker compose -f "$COMPOSE_FILE" exec -T auth sh -c 'printf %s "$GOTRUE_URI_ALLOW_LIST"')

  if [[ "$active_site" != "$expected_site" ||
        "$active_api" != "$expected_api" ||
        "$active_redirect" != "$expected_redirect" ]]; then
    echo "ERROR: authentication service loaded stale public URLs." >&2
    echo "Expected site: $expected_site" >&2
    echo "Active site:   ${active_site:-<empty>}" >&2
    echo "Expected API:  $expected_api" >&2
    echo "Active API:    ${active_api:-<empty>}" >&2
    echo "Expected reset allow-list: $expected_redirect" >&2
    echo "Active reset allow-list:   ${active_redirect:-<empty>}" >&2
    exit 1
  fi

  echo "   authentication URLs verified for $expected_site"
}

ensure_functions_main() {
  mkdir -p "$FN_DST/main"
  if [[ -f "$FN_DST/main/index.ts" ]]; then
    echo "   self-host function router found"
    return 0
  fi

  echo "   self-host function router missing; creating $FN_DST/main/index.ts"
  cat > "$FN_DST/main/index.ts" <<'TS'
console.log('main function router started')

Deno.serve(async (req: Request) => {
  const url = new URL(req.url)
  const pathParts = url.pathname.split('/')
  const serviceName = pathParts[1]

  if (!serviceName) {
    return new Response(JSON.stringify({ msg: 'missing function name in request' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const servicePath = `/home/deno/functions/${serviceName}`
  console.error(`serving the request with ${servicePath}`)

  try {
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath,
      memoryLimitMb: 150,
      workerTimeoutMs: 120000,
      noModuleCache: false,
      importMapPath: null,
      envVars: Object.entries(Deno.env.toObject()),
    })
    return await worker.fetch(req)
  } catch (e) {
    return new Response(JSON.stringify({ msg: e instanceof Error ? e.toString() : String(e) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
TS
}

verify_function_entrypoint() {
  local name="$1"
  if [[ -f "$FN_DST/$name/index.ts" ]]; then
    echo "   $name entrypoint found"
  else
    echo "ERROR: $name/index.ts missing from deployed functions at $FN_DST" >&2
    echo "Expected: $FN_DST/$name/index.ts" >&2
    echo "Current deployed function folders:" >&2
    ls -la "$FN_DST" >&2 || true
    exit 1
  fi
}

verify_ceo_skip_schema() {
  local present
  present=$(docker compose -f "$COMPOSE_FILE" exec -T db \
    psql -U supabase_admin -d postgres -tAc \
    "SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='buyer_approval_flows' AND column_name='skip_ceo_office'" \
    2>/dev/null | tr -d '[:space:]')
  if [[ "$present" != "1" ]]; then
    echo "ERROR: required database column buyer_approval_flows.skip_ceo_office is missing." >&2
    echo "Re-run this deployment without --skip-migrations before deploying the frontend." >&2
    exit 1
  fi
  echo "   CEO Office skip schema verified"
}

verify_kyc_database_access() {
  local provider_count grant_count
  provider_count=$(docker compose -f "$COMPOSE_FILE" exec -T db \
    psql -U supabase_admin -d postgres -tAc \
    "SELECT count(*) FROM public.api_providers WHERE provider_name IN ('GST_OCR','PAN_OCR','BANK_OCR') AND is_enabled IS TRUE" \
    2>/dev/null | tr -d '[:space:]')
  grant_count=$(docker compose -f "$COMPOSE_FILE" exec -T db \
    psql -U supabase_admin -d postgres -tAc \
    "SELECT count(*) FROM (VALUES ('api_providers'),('api_credentials')) AS required(table_name) WHERE has_table_privilege('service_role', format('public.%I', table_name), 'SELECT')" \
    2>/dev/null | tr -d '[:space:]')
  [[ "$provider_count" == "3" ]] || { echo "ERROR: expected enabled GST_OCR, PAN_OCR, and BANK_OCR provider rows; found $provider_count." >&2; exit 1; }
  [[ "$grant_count" == "2" ]] || { echo "ERROR: service_role cannot read both KYC configuration tables. Run migrations first." >&2; exit 1; }
  echo "   KYC/OCR provider rows and database grants verified"
}

verify_kyc_function_health() {
  local anon_key provider response attempt
  anon_key=$(sed -n 's/^ANON_KEY=//p' "$ENV_FILE" | tail -1)
  [[ -n "$anon_key" ]] || { echo "ERROR: ANON_KEY is missing from $ENV_FILE; cannot verify KYC function." >&2; exit 1; }

  for provider in GST_OCR PAN_OCR BANK_OCR; do
    response=""
    for attempt in 1 2 3 4 5; do
      response=$(curl --silent --show-error --fail-with-body \
        --connect-timeout 10 --max-time 30 \
        -H "apikey: $anon_key" \
        -H "Authorization: Bearer $anon_key" \
        -H "Content-Type: application/json" \
        --data "{\"providerName\":\"$provider\",\"healthCheck\":true}" \
        "${PUBLIC_BASE_URL%/}/supabase/functions/v1/kyc-api-execute" 2>/dev/null) && break
      sleep 2
    done
    [[ -n "$response" ]] || { echo "ERROR: $provider KYC health request failed after five attempts." >&2; exit 1; }
    if [[ "$response" != *'"healthcheck":true'* || "$response" != *'"ok":true'* ]]; then
      echo "ERROR: $provider is not readable by the deployed KYC function." >&2
      echo "Safe response: $(printf '%s' "$response" | sed -E 's/(credential_value|token|apikey|authorization)"?[^,}]*/\1":"[redacted]"/Ig')" >&2
      exit 1
    fi
    echo "   $provider function health verified"
  done
}

echo "=========================================================="
echo " VMS self-host deploy   $(date -Is)"
echo " Source repo : $SOURCE_DIR"
echo " App root    : $APP_ROOT"
echo "=========================================================="

# Keep GoTrue's public links aligned with the portal domain on code updates.
# Pass PUBLIC_BASE_URL explicitly when a domain changes, for example:
# PUBLIC_BASE_URL=https://vyapaar.ramky.com sudo -E bash scripts/selfhost/deploy-latest.sh
if [[ -n "${PUBLIC_BASE_URL:-}" && -f "$ENV_FILE" ]]; then
  PUBLIC_BASE_URL="${PUBLIC_BASE_URL%/}"
  echo ">> Updating authentication URLs for $PUBLIC_BASE_URL"
  set_backend_env SITE_URL "$PUBLIC_BASE_URL"
  set_backend_env API_EXTERNAL_URL "${PUBLIC_BASE_URL}/supabase"
  set_backend_env SUPABASE_PUBLIC_URL "${PUBLIC_BASE_URL}/supabase"
  set_backend_env ADDITIONAL_REDIRECT_URLS "${PUBLIC_BASE_URL}/reset-password"
  echo ">> Recreating auth so the updated URL configuration is loaded"
  docker compose -f "$COMPOSE_FILE" up -d --force-recreate auth
  echo ">> Verifying active authentication URLs"
  verify_auth_urls "$PUBLIC_BASE_URL"
elif [[ -z "${PUBLIC_BASE_URL:-}" ]]; then
  echo "ERROR: PUBLIC_BASE_URL is required so authentication links cannot retain a stale environment address." >&2
  echo "Example: sudo PUBLIC_BASE_URL=http://10.200.1.7 bash $0 --skip-migrations --skip-frontend" >&2
  exit 1
fi

ensure_existing_vendor_bucket() {
  local service_key kong_port response_code response_file
  service_key=$(grep -E '^(SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY)=' "$ENV_FILE" | head -n 1 | cut -d= -f2- || true)
  kong_port=$(grep -E '^KONG_HTTP_PORT=' "$ENV_FILE" | head -n 1 | cut -d= -f2- || true)
  [[ -n "$service_key" ]] || { echo "ERROR: service-role key is required for private bucket provisioning." >&2; exit 1; }
  response_file=$(mktemp /tmp/existing-vendor-bucket.XXXXXX.json)
  response_code=$(curl -sS -o "$response_file" -w '%{http_code}' \
    -X POST "http://127.0.0.1:${kong_port:-8000}/storage/v1/bucket" \
    -H "Authorization: Bearer $service_key" -H "apikey: $service_key" \
    -H 'Content-Type: application/json' \
    --data '{"id":"existing-vendor-documents","name":"existing-vendor-documents","public":false,"allowed_mime_types":["application/pdf","image/jpeg","image/png","image/webp"]}')
  if [[ "$response_code" != "200" && "$response_code" != "201" && "$response_code" != "409" ]]; then
    echo "ERROR: could not provision existing-vendor-documents bucket (HTTP $response_code)." >&2
    cat "$response_file" >&2
    rm -f "$response_file"
    exit 1
  fi
  rm -f "$response_file"
  echo "   existing-vendor-documents private bucket ready"
}

# ---------- 1. Migrations ----------
if [[ $SKIP_MIG -eq 0 && -d "$SOURCE_DIR/supabase/migrations" ]]; then
  echo ">> Syncing SQL migrations -> $MIG_DIR"
  mkdir -p "$MIG_DIR"
  rsync -a --delete "$SOURCE_DIR/supabase/migrations/" "$MIG_DIR/"

  # This additive migration is generated by the managed migration system.
  # Give it a timestamped self-host name so the existing runner applies it.
  CEO_SKIP_MIGRATION="$SOURCE_DIR/drizzle/migrations/0001_add_ceo_office_skip_to_approval_flows.sql"
  if [[ -f "$CEO_SKIP_MIGRATION" ]]; then
    cp -f "$CEO_SKIP_MIGRATION" "$MIG_DIR/20260922065300_add_ceo_office_skip_to_approval_flows.sql"
  else
    echo "ERROR: required CEO Office skip migration is missing from the source checkout." >&2
    exit 1
  fi
  KYC_GRANTS_MIGRATION="$SOURCE_DIR/drizzle/migrations/0002_ensure_kyc_service_role_grants.sql"
  if [[ -f "$KYC_GRANTS_MIGRATION" ]]; then
    cp -f "$KYC_GRANTS_MIGRATION" "$MIG_DIR/20260930104000_ensure_kyc_service_role_grants.sql"
  else
    echo "ERROR: required KYC service-role grants migration is missing from the source checkout." >&2
    exit 1
  fi

  EXISTING_VENDOR_MIGRATION="$SOURCE_DIR/drizzle/migrations/0006_add_existing_vendor_revalidation.sql"
  if [[ -f "$EXISTING_VENDOR_MIGRATION" ]]; then
    cp -f "$EXISTING_VENDOR_MIGRATION" "$MIG_DIR/20261216020000_add_existing_vendor_revalidation.sql"
  else
    echo "ERROR: required Existing Vendor Revalidation migration is missing from the source checkout." >&2
    exit 1
  fi

  ON_BEHALF_MIGRATION="$SOURCE_DIR/drizzle/migrations/0007_existing_vendor_on_behalf_document_access.sql"
  if [[ -f "$ON_BEHALF_MIGRATION" ]]; then
    cp -f "$ON_BEHALF_MIGRATION" "$MIG_DIR/20261216054700_existing_vendor_on_behalf_document_access.sql"
  else
    echo "ERROR: required Existing Vendor on-behalf document migration is missing." >&2
    exit 1
  fi

  SHARED_REGISTRATION_MIGRATION="$SOURCE_DIR/drizzle/migrations/0008_add_existing_vendor_registration_identity.sql"
  if [[ -f "$SHARED_REGISTRATION_MIGRATION" ]]; then
    cp -f "$SHARED_REGISTRATION_MIGRATION" "$MIG_DIR/20261216092000_add_existing_vendor_registration_identity.sql"
  else
    echo "ERROR: required Existing Vendor shared registration migration is missing." >&2
    exit 1
  fi

  EXISTING_REFERENCES_MIGRATION="$SOURCE_DIR/drizzle/migrations/0009_add_existing_vendor_submission_references.sql"
  if [[ -f "$EXISTING_REFERENCES_MIGRATION" ]]; then
    cp -f "$EXISTING_REFERENCES_MIGRATION" "$MIG_DIR/20261216101500_add_existing_vendor_submission_references.sql"
  else
    echo "ERROR: required Existing Vendor submission reference migration is missing." >&2
    exit 1
  fi

  PAUSE_MIGRATION="$SOURCE_DIR/drizzle/migrations/0010_pause_existing_vendor_document_writes.sql"
  if [[ -f "$PAUSE_MIGRATION" ]]; then
    cp -f "$PAUSE_MIGRATION" "$MIG_DIR/20261219070000_pause_existing_vendor_document_writes.sql"
  else
    echo "ERROR: required Existing Vendor temporary pause migration is missing." >&2
    exit 1
  fi

  RESTORE_MIGRATION="$SOURCE_DIR/drizzle/migrations/0014_restore_existing_vendor_document_writes.sql"
  if [[ -f "$RESTORE_MIGRATION" ]]; then
    cp -f "$RESTORE_MIGRATION" "$MIG_DIR/20261228130500_restore_existing_vendor_document_writes.sql"
  else
    echo "ERROR: required Existing Vendor document restoration migration is missing." >&2
    exit 1
  fi

  for REVIEW_MIGRATION in 0015_existing_vendor_simple_review_and_references 0016_existing_vendor_review_list_access 0017_existing_vendor_field_acknowledgement_completion 0018_fix_existing_vendor_comparison_paths 0019_existing_vendor_reference_copy 0020_retire_existing_vendor_clarification 0021_existing_vendor_year_references; do
    REVIEW_SOURCE="$SOURCE_DIR/drizzle/migrations/$REVIEW_MIGRATION.sql"
    if [[ ! -f "$REVIEW_SOURCE" ]]; then echo "ERROR: required Existing Vendor review migration is missing: $REVIEW_MIGRATION" >&2; exit 1; fi
    case "$REVIEW_MIGRATION" in
      0015*) REVIEW_STAMP=20261229144000 ;;
      0016*) REVIEW_STAMP=20261229144300 ;;
      0017*) REVIEW_STAMP=20261229150000 ;;
      0018*) REVIEW_STAMP=20261229150300 ;;
      0019*) REVIEW_STAMP=20261230130000 ;;
      0020*) REVIEW_STAMP=20261230140000 ;;
      0021*) REVIEW_STAMP=20270101090000 ;;
    esac
    cp -f "$REVIEW_SOURCE" "$MIG_DIR/${REVIEW_STAMP}_${REVIEW_MIGRATION#*_}.sql"
  done

  RUNNER="$APP_ROOT/run-migrations.sh"
  # Always refresh the runner so deployment fixes are not hidden by an older copy.
  cp -f "$SOURCE_DIR/scripts/selfhost/run-migrations.sh" "$RUNNER"
  chmod +x "$RUNNER"
  bash "$RUNNER"
fi

echo ">> Provisioning Existing Vendor Revalidation private storage"
ensure_existing_vendor_bucket
echo ">> Verifying required approval-flow schema"
verify_ceo_skip_schema
echo ">> Verifying KYC/OCR database readiness"
verify_kyc_database_access

# ---------- 2. Edge functions ----------
if [[ $SKIP_FN -eq 0 && -d "$SOURCE_DIR/supabase/functions" ]]; then
  echo ">> Syncing edge functions -> $FN_DST"
  mkdir -p "$FN_DST"
  # Do not --delete: self-host requires the upstream/generated 'main' router.
  # Deleting it causes InvalidWorkerCreation/could not find entrypoint errors.
  rsync -a --exclude '_shared' "$SOURCE_DIR/supabase/functions/" "$FN_DST/"
  if [[ -d "$SOURCE_DIR/supabase/functions/_shared" ]]; then
    rsync -a "$SOURCE_DIR/supabase/functions/_shared/" "$FN_DST/_shared/"
  fi
  echo ">> Verifying self-host function router and critical functions"
  ensure_functions_main
  verify_function_entrypoint "main"
  verify_function_entrypoint "upload-vendor-document"
  verify_function_entrypoint "kyc-api-execute"
  verify_function_entrypoint "log-login-attempt"
  verify_function_entrypoint "manage-existing-vendor-invitations"
  verify_function_entrypoint "send-existing-vendor-invitation"
  verify_function_entrypoint "claim-existing-vendor-invite"
  verify_function_entrypoint "manage-existing-vendor-revalidation"
  verify_function_entrypoint "list-existing-vendor-approvals"
  verify_function_entrypoint "process-existing-vendor-approval"
  verify_function_entrypoint "manage-existing-vendor-reconciliation"
  verify_function_entrypoint "sync-existing-vendor-sap"
  verify_function_entrypoint "sync-existing-vendor-dms"
  for DMS_HELPER in "sync-existing-vendor-dms/transport.ts" "_shared/dms-response.ts"; do
    [[ -f "$FN_DST/$DMS_HELPER" ]] || { echo "ERROR: required DMS helper missing: $DMS_HELPER" >&2; exit 1; }
  done
  echo ">> Verifying password-reset direct portal link guard"
  grep -q "password-reset-direct-portal-v2" "$FN_DST/send-password-reset/index.ts" \
    && echo "   password-reset direct portal link guard found" \
    || { echo "ERROR: current send-password-reset link guard missing from deployed functions"; exit 1; }
  echo ">> Verifying WHOLDTAX final-boundary fix in deployed functions"
  grep -R "wholdtax-final-boundary-v2" "$FN_DST/sync-vendor-to-sap" "$FN_DST/sync-vendors-to-sap-bulk" >/dev/null \
    && echo "   WHOLDTAX fix marker found" \
    || { echo "ERROR: WHOLDTAX fix marker missing from deployed functions"; exit 1; }
  echo ">> Recreating functions container so edge-runtime reloads function entrypoints"
  docker compose -f "$COMPOSE_FILE" up -d --force-recreate functions || docker compose -f "$COMPOSE_FILE" restart functions
  echo ">> Verifying deployed KYC/OCR provider access"
  verify_kyc_function_health
fi

# ---------- 3. Frontend ----------
if [[ $SKIP_FE -eq 0 ]]; then
  if [[ $SKIP_BUILD -eq 0 ]]; then
    echo ">> Building frontend in $SOURCE_DIR"
    ( cd "$SOURCE_DIR" && (npm ci || npm install) && npm run build )
  fi
  if [[ -d "$SOURCE_DIR/dist" ]]; then
    echo ">> Deploying dist/ -> $FRONTEND_DIR/dist/"
    mkdir -p "$FRONTEND_DIR/dist"
    rsync -a --delete "$SOURCE_DIR/dist/" "$FRONTEND_DIR/dist/"
  else
    echo "WARNING: no dist/ found in $SOURCE_DIR — skipping frontend deploy"
  fi
  # Bust browser cache by reloading nginx (and the new index.html hashes
  # already force fresh JS/CSS).
  nginx -t && systemctl reload nginx || true
fi

# ---------- 4. Re-seed approval progress for stuck submitted vendors ----------
# Heals (a) vendors in *_review with no progress rows, and (b) vendors in
# *_review with a buyer invitation but no BUYER stage row (created by the
# old pre-BUYER-stage seed function). seed_vendor_approval_progress() does
# DELETE+INSERT, so re-running it on case (b) safely rebuilds the chain
# starting with the BUYER row so the buyer screen shows the vendor.
echo ">> Re-seeding approval progress for stuck submitted vendors"
docker compose -f "$COMPOSE_FILE" exec -T db \
  psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE v record;
BEGIN
  FOR v IN
    SELECT ven.id
    FROM public.vendors ven
    WHERE ven.status::text IN (
      'buyer_review','scm_manager_review','scm_head_review',
      'finance_1_review','finance_2_review','ceo_office_review'
    )
      AND (
        NOT EXISTS (
          SELECT 1 FROM public.vendor_approval_progress p WHERE p.vendor_id = ven.id
        )
        OR (
          EXISTS (SELECT 1 FROM public.vendor_invitations vi WHERE vi.vendor_id = ven.id)
          AND NOT EXISTS (
            SELECT 1 FROM public.vendor_approval_progress p
            WHERE p.vendor_id = ven.id AND p.stage = 'BUYER'
          )
        )
      )
  LOOP
    PERFORM public.seed_vendor_approval_progress(v.id);
    RAISE NOTICE 'Re-seeded approval chain for vendor %', v.id;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
SQL

echo ""
echo "Done. Verify with:"
echo "  curl -I ${PUBLIC_BASE_URL:-http://${HOST_IP:-127.0.0.1}}/"
echo "  docker compose -f $COMPOSE_FILE logs -f functions"
