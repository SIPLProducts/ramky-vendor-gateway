# Use the Existing DMS Upload API for Vendor DMS

## Goal
Enable **Sync Selected Documents** in Existing Vendor → Vendor DMS using the same DMS upload API already used by SAP Sync → DMS Sync. Keep New Vendor functionality, Existing Vendor review rules and separate records unchanged.

## What was checked
- The existing New Vendor sender uses the configured middleware and a batched `BP_LIFNR` / `FILE_UPLOAD` request, preferring `/sap/dms/upload` with the existing compatibility fallback.
- Existing Vendor currently has a different sender: it requires a configuration named `Existing Vendor DMS Update`, sends documents individually with a different payload, and does not accept selected document IDs.
- The Vendor DMS screen currently disables sending and displays an integration-pending notice.
- The live configuration includes an active `Documents Uploading` entry and configured middleware settings; this does not establish SAP connectivity or successful document creation.
- Per-file status is derived from saved confirmation events for the document ID and file path. Existing completion requires vendor-data acknowledgement and DMS confirmation.

## Implementation order

### 1. Reuse the existing upload contract
- Make Existing Vendor use the same middleware configuration resolution, authentication, URL normalization, upload endpoint order, file-path convention and batch payload as the current DMS sender.
- Build the batch on the server using the Existing Vendor SAP vendor code and selected files from Existing Vendor storage.
- Reuse the strict DMS response assessment: successful transport plus non-empty SAP message rows, all with `MSGTYP: S`. Empty responses, generic success flags and mixed/error rows do not confirm sync.
- Remove the Existing Vendor sender's requirement for a separate `Existing Vendor DMS Update` configuration.
- Leave the working New Vendor sender unchanged. Reuse its response assessor and isolate equivalent transport logic in an Existing Vendor helper; a portal-wide DMS refactor is outside this request.

### 2. Validate and sync selected documents safely
- Accept the Existing Vendor record ID and a non-empty, unique set of selected document IDs; never accept caller-supplied vendor codes, file contents or paths.
- Preserve authenticated screen/company access and the current saved nineteen-field plus overall acknowledgement gate.
- Reject documents belonging to another vendor, previous versions, missing files, or changed selections before sending.
- Upload only selected, unconfirmed current versions. Selecting a checkbox alone never calls SAP.
- Record confirmed document IDs, paths and results in Existing Vendor events, compatible with the current per-file status reader. No writes to New Vendor tables or storage.
- Partial selections may become Synced individually; keep overall DMS Pending until every required current document has a saved confirmation.
- Recheck current review validity and document versions before saving overall completion. Failed transport, unclear/mixed SAP responses or failed saves must not report completion. If SAP succeeds but saving fails, explain that SAP must be checked before retrying.

### 3. Enable Vendor DMS controls
- Replace integration-pending copy with clear selection and sync instructions.
- Enable **Sync Selected Documents** only for an authorized editable review with Vendor Data verified, eligible selected documents and no request in progress.
- Keep the All Existing Vendor preview read-only; retain View/Download, action colors and document version labels.
- Show sending progress, a clear result and retryable failure feedback. Preserve selection on failure and prevent duplicate clicks while sending.
- Refresh saved details, per-file statuses, the reconciliation queue and All Existing Vendor after confirmation without performing a fresh SAP comparison or resetting acknowledgements.

### 4. Preserve the completion flow
- Vendor Data incomplete → Pending Vendor Data.
- Vendor Data verified but any required current document unconfirmed → Pending Vendor DMS Sync.
- Vendor Data verified and all required current documents confirmed → Completed, removed from Reconciliation Queue and retained in All Existing Vendor, its saved preview and Excel export.
- Preserve existing historic completion and acknowledgement records; no bulk status changes or renumbering.

## Technical scope
- Update `sync-existing-vendor-dms`, its focused helpers/tests and the Vendor DMS section in `ExistingVendorReconciliation.tsx`.
- Reuse the response contract from `sync-vendor-to-dms/response.ts` without changing New Vendor authorization or persistence.
- Use the existing data-verification SQL helper and existing event storage. No schema migration is planned.
- Check the self-hosted updater includes the changed function and all local helper dependencies. Deploy the changed Existing Vendor function on Lovable Cloud; self-hosted Quality/Production requires its own rollout.

## Verification
- Tests for exact batch contract, selected-only sending, unauthorized and foreign/old documents, missing files, pending acknowledgement, success, empty/mixed/error responses, failed persistence, partial selection, final completion and already-confirmed versions.
- Retain and run the existing New Vendor DMS response tests and Existing Vendor review/export tests.
- Browser checks for disabled reasons, checkbox selection without sending, pending state, failed retry, per-file confirmation, final queue removal and read-only All Existing Vendor preview.
- Clean platform build check and real Deno dependency/startup verification.
- Do not send real vendor documents during automated checks. Real SAP upload verification requires an explicitly approved test record and document selection on a server that can reach the configured middleware; otherwise report that transport was simulated and real upload remains unverified.
