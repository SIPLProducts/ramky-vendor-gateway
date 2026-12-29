# Existing Vendor KYC Revalidation — Deployment and Verification

## Nineteen-field acknowledgement and completion (29 December 2026)

The reconciliation screen now requires acknowledgement of all seven Field Comparison rows and all twelve Contact, Address & Classification rows before overall Vendor Data acknowledgement. Matched fields store the server-generated `Acknowledged by <reviewer>` remark. Different or Missing Data fields require the reviewer's own remark. Acknowledgement records review only; it does not change SAP, accept vendor values, or pass KYC. Changes to SAP, submitted data or KYC evidence clear the field and overall receipts.

All Existing Vendor shows Vendor Data, DMS and Overall Status. Overall Status becomes **Completed** only when Vendor Data is Verified and the DMS sync is confirmed. `sync-existing-vendor-dms` refuses to run before the server-side nineteen-field and overall gate passes, and records each successfully confirmed document in the completion event. Selecting documents in the browser still does not send them; the DMS API contract remains pending.

For Quality/Production, back up first, then apply `drizzle/migrations/0017_existing_vendor_field_acknowledgement_completion.sql` followed by `drizzle/migrations/0018_fix_existing_vendor_comparison_paths.sql` exactly once. Deploy `manage-existing-vendor-reconciliation` and `sync-existing-vendor-dms` with the complete `_shared/` dependencies, and replace the complete frontend `dist/` built with that environment's values. The self-hosted `deploy-latest.sh` copies both new migrations automatically. No DMS API integration is included and no New Vendor migration is required.

Verify with a non-production test record: a matched field needs no manual remark and names the reviewer; a different/missing field rejects an empty remark; overall acknowledgement is blocked until all nineteen fields are acknowledged; DMS is blocked before overall acknowledgement; and only explicit successful SAP document responses produce Completed. Existing completed records remain Completed for historical compatibility until their review data changes. Rollback requires restoring the frontend/functions and reversing only the new review schema through a new, reviewed migration; do not delete production review receipts.

## Restoration (28 December 2026)

The temporary pause is withdrawn. Existing Vendor screens, permission controls and authorized actions are enabled again. New Vendor behavior, PAN/Aadhaar labels, custom-role Data Scope and unrelated security policies are unchanged.

For Quality/Production, back up the current frontend and function source, apply only `drizzle/migrations/0014_restore_existing_vendor_document_writes.sql`, deploy all nine Existing Vendor functions listed below plus `claim-vendor-invite` with their shared dependencies, and replace the complete frontend output built with that server's environment. The new migration removes only the three temporary storage write blocks; all existing private-file authorization remains. No records, files or permissions are deleted. Do not rerun historical migrations on an existing server. The automated deployment script includes the restoration after the historical pause migration.

Verify the Existing Vendor invitation tab, permission controls, secure links, approvals and reconciliation with an authorized Quality account. Check private document preview/upload on an editable test record; expired links must use the normal resend flow. Live SAP/KYC/email/DMS checks still require the Quality services. To pause again, disable both availability flags and apply the same three restrictive pause policies in a new migration; restoring an old frontend alone does not pause server actions.

## Presentation-only visibility setting

Admin Configuration → Screen Config → Existing Vendor Configuration now offers **Show Existing Vendor Screens** with its own Save Changes button. It defaults to On when no setting is saved. Off hides Existing Vendor navigation, invitation/on-behalf controls, registration, approvals/reconciliation, audit tabs, process badges/filters, permission controls and Existing Vendor API entries in SAP API Settings. It also excludes those entries from the screen's API export and test selection, and hides direct editing links. Re-enabling respects the same saved permissions.

The setting is stored as `screen_config_existing_vendor` with `{ "visible": true }` or `{ "visible": false }` in the existing `portal_config` table. Existing administrator write rules are reused; no table, column, policy or migration is added. Each environment saves its own value. Functions remain enabled and existing authorization, document policies, API configuration and workflow routing are unchanged. This switch is not an API shutdown.

For this visibility feature, deploy only the complete updated frontend built using Quality/Production's environment. No edge function deployment or container restart is needed, and no migration is needed. If the earlier restoration itself has not yet reached that server, follow its separate restoration rollout above. Open Screen Config, save Off, reload, verify direct links and SAP API entries, then save On and confirm the permitted screens return. Other sessions refresh their setting on page focus/reload. Do not modify or delete API configuration to hide it.

Controlled browser checks verify save/reload, navigation on desktop/mobile, direct-link boundaries without process requests, invitation/audit/role controls, API rows/export/edit and retry after settings failure. Real Quality/Production rollout and a real administrator save remain environment-specific checks.

## What is included

Process B is separate from New Vendor Onboarding. It adds:

- New Vendor / Existing Vendor invitation sub-tabs, SAP vendor-code lookup, validity and per-invitation approval routing.
- A token-protected `/revalidate-vendor` page that reuses the full Vendor Registration Form, with read-only Existing Vendor Code/Name, PAN, GST, MSME/Udyam and bank verification, all organization/contact/financial steps, draft saving, declaration and clarification-only editing.
- Separate revalidation records, documents, approval progress and audit events. New-vendor `vendors` and `vendor_approval_progress` records are not changed by Process B.
- User Management process filters, Role Permissions and Custom Roles tabs. Existing invitation access is inherited by both invitation processes; existing SAP Sync access is inherited by reconciliation until an administrator sets an explicit process permission.
- Existing Vendor Approval queues using the shared buyer/company matrix, plus a reconciliation workbench with three-way comparison, mandatory discrepancy resolution and bank maker-checker review.
- Manual SAP confirmation or configured SAP/DMS updates. HTTP success alone never marks a sync complete.

## Automated self-hosted deployment

Use the existing deployment workflow from the updated source checkout:

```bash
sudo PUBLIC_BASE_URL=https://your-portal.example bash scripts/selfhost/deploy-latest.sh
```

Deploy to Quality first. The script now:

1. Copies and applies `drizzle/migrations/0006_add_existing_vendor_revalidation.sql` as `20261216020000_add_existing_vendor_revalidation.sql`.
2. Creates the private `existing-vendor-documents` bucket through the local Storage API. Creation is idempotent; PDF, JPEG, PNG and WebP files are allowed.
3. Syncs all function source and shared dependencies, verifies the new entrypoints and recreates the functions container.
4. Builds and replaces the complete frontend `dist/`, including `index.html` and assets.

The backend environment must already contain its service-role key and Kong port. The script reads them without printing them. Do not put credentials in source, tickets or chat.

## Deployed database and storage objects

The additive migration changes `vendor_invitations` only by adding optional Process B fields. Existing rows default to `new_vendor` and `standard_approval`.

New tables:

- `existing_vendor_revalidations`
- `existing_vendor_documents`
- `existing_vendor_approval_progress`
- `existing_vendor_revalidation_events`
- `sap_vendor_master_cache`

New permission keys:

- `vendor_invitations_new`
- `vendor_invitations_existing`
- `existing_vendor_reconciliation`

The private bucket is `existing-vendor-documents`. Do not make it public. Its policies allow authenticated users to act only on revalidations visible under the process-access, tenant, ownership and editable-state rules.

## Functions and shared dependencies

Deploy the complete `supabase/functions/` directory with the normal script. The Process B entrypoints are:

- `manage-existing-vendor-invitations`
- `send-existing-vendor-invitation`
- `claim-existing-vendor-invite`
- `manage-existing-vendor-revalidation`
- `list-existing-vendor-approvals`
- `process-existing-vendor-approval`
- `manage-existing-vendor-reconciliation`
- `sync-existing-vendor-sap`
- `sync-existing-vendor-dms`

Required shared files include:

- `_shared/existing-vendor.ts`
- `_shared/existing-vendor-reconciliation.ts`
- `_shared/existing-vendor-registration.ts`
- `_shared/sap-success.ts`
- `_shared/approval-routing.ts`
- `_shared/batched-query.ts`
- `_shared/auth.ts`
- `_shared/invoke-function.ts`

Keep other existing functions and shared files. Test files do not need deployment.

## Frontend routes and main files

Routes:

- Public secure link: `/revalidate-vendor?token=...`
- Protected approvals: `/approvals/existing-vendor`
- Protected reconciliation: `/sap/existing-vendor-reconciliation`

Main additions and integrations:

- `src/components/admin/ExistingVendorInvitations.tsx`
- `src/components/admin/ExistingVendorAuditLogs.tsx`
- `src/components/existing-vendor/RevalidationKycCard.tsx`
- `src/components/existing-vendor/revalidationApi.ts`
- `src/pages/ExistingVendorRevalidation.tsx`
- `src/pages/ExistingVendorApprovals.tsx`
- `src/pages/ExistingVendorReconciliation.tsx`
- `src/lib/existingVendorReconciliation.ts`
- `src/lib/existingVendorRegistration.ts`
- `src/lib/vendorRegistrationDefaults.ts`
- `src/pages/AdminInvitations.tsx`
- `src/pages/UserManagement.tsx`
- `src/pages/RolePermissions.tsx`
- `src/components/admin/CustomRolePermissionsMatrix.tsx`
- `src/hooks/useScreenPermissions.tsx`
- `src/pages/AuditLogs.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/components/layout/MobileHeader.tsx`
- `src/App.tsx`

Replace the whole served `dist/`; copying only one hashed bundle leaves stale HTML or cached assets.

## SAP, DMS and email configuration

No live SAP vendor-master, update or DMS operation was available in the connected environment. Configure and test these exact active `sap_api_configs` names in Quality before Production:

### `Existing Vendor Details`

Used by invitation lookup and reconciliation refresh.

- Set `base_url` and `endpoint_path` (for Quality, `/vendor/taxf4/help?sap-client=300`), HTTP method `POST`, authentication, credentials and timeout. Proxy mode uses the existing middleware `/sap/proxy` or `/api/sap/proxy` contract and requires the middleware URL and proxy secret.
- Invitation and on-behalf Lookup sends `{ "VEND_CODE": "<entered code>", "LINK_GET": "X", "DETAIL_GET": "" }`. Company selection is optional before Lookup.
- The summary array maps `VEND_NAME` to Vendor Name, `COMP_CODE` to an accessible active `tenants.code`, and `COMP_NAME` to the displayed SAP company. The resolved tenant UUID is saved with the invitation and cache.
- If several accessible companies are returned, the user must select one and retry. Unknown or unauthorized companies fail closed. Changing the code or company invalidates the previous Lookup.
- The summary does not need to echo the vendor code; the validated entered code is retained. Detailed refresh sends `LINK_GET` blank and `DETAIL_GET: "X"`, and supports the supplied lowercase detail fields. Summary data never replaces a detailed reconciliation snapshot.
- The SAP vendor cache remains unique per tenant and vendor code. No database migration is required for this update.

### `Existing Vendor Update`

Used only after reconciliation. It sends the SAP vendor code and fields whose accepted decisions are confirmed. Set `update_endpoint` or `endpoint_path`, method and authentication. A response must contain explicit SAP messages and every message must be type `S`; an empty, partial or error response fails closed.

### `Existing Vendor DMS Update`

Used after SAP update confirmation. Current PAN, GST and bank documents are uploaded individually as base64 content. Each document must receive explicit all-success SAP messages. Empty or error responses leave the record incomplete.

Invitation email uses the existing `smtp_email_configs`: the inviter's sender configuration first, then the latest active fallback. Verify SMTP separately; invitation creation can succeed while email delivery reports an error.

## Verification checklist

1. Sign in with a role that previously had Vendor Invitations and SAP Sync access. Confirm New Vendor and Existing Vendor tabs and reconciliation access are present.
2. In User Management, filter New Vendor and Existing Vendor access. In Role Permissions and Custom Roles, confirm inherited access and process sub-tabs. Change one explicit permission and confirm legacy fallback no longer overrides it.
3. Create an Existing Vendor invitation using a real Quality SAP code. Confirm Lookup sends LINK_GET=X, fills Vendor Name from VEND_NAME, automatically selects the accessible company by COMP_CODE and displays COMP_NAME. Then confirm validity, Direct to Reconciliation routing, email and secure link. Repeat with Create Vendor on behalf and test DETAIL_GET=X during reconciliation refresh.
4. Open the link in a fresh browser. Confirm the full shared Vendor Registration Form appears with auto-populated read-only Existing Vendor Code and Existing Vendor Name. Upload and verify real PAN, GST and bank documents; test MSME registered and not registered paths. Complete organization, contact, financial and review steps. Save a draft and reopen it. Repeat through Create Vendor on behalf.
5. Confirm a failed replacement leaves the accepted document and verification untouched. Submit and verify status `reconciliation_pending`.
6. Create a Standard Approval invitation. Confirm the shared matrix creates Buyer, SCM CO, SCM Head, Finance 1 and Finance 2 stages, skipping CEO Office when MSME is not registered. Approve in order with comments and verify reconciliation unlocks only at the end.
7. In reconciliation, resolve every mismatch. Confirm bank acceptance requires a second reviewer. Test Request Clarification and verify only selected sections are editable by the vendor.
8. Test manual SAP confirmation with a reference. Then test configured SAP and DMS updates against Quality, including empty and error responses; verify they do not show completed.
9. Check Audit Logs → Existing Vendor for invitation, submission, approvals, clarification, reconciliation and sync events.
10. Confirm New Vendor invitations, registration, approvals and SAP Sync still behave as before.

## Verification completed and limits

Focused browser checks used an isolated test account and stubbed KYC responses. They covered both routing modes, all four cards, draft/submit, five sequential approvals, comparison decisions, reconciliation and manual sync. The fictional records and six private uploads were deleted after the checks. Unit tests cover reconciliation normalization and fail-closed SAP/DMS responses; TypeScript compilation and the preview build passed.

These checks do not prove live SAP master lookup, real KYC providers, SMTP delivery, automated SAP update, DMS transport or self-hosted Quality/Production behavior. Those remain environment verification steps; no real Production transaction was performed.

## Create Vendor on behalf update

The Existing Vendor Revalidation tab now has **Create Vendor** alongside **Existing Vendor Invitation**. Create Vendor performs SAP lookup, creates a buyer-owned draft without email, and opens `/revalidate-vendor?onBehalfOf=<invitation-id>` without changing the buyer’s session. Eligible drafts have **Continue Revalidation**.

Apply `drizzle/migrations/0007_existing_vendor_on_behalf_document_access.sql`; the deployment script copies it as `20261216054700_existing_vendor_on_behalf_document_access.sql`. This extends the existing private document helper only for the recorded creating buyer with current company/process access and a valid editable invitation. It does not make the bucket public or assign the buyer as `vendor_user_id`.

Deploy the complete function source and shared dependencies, especially `manage-existing-vendor-invitations`, `manage-existing-vendor-revalidation`, `_shared/existing-vendor.ts`, and `claim-existing-vendor-invite` (the shared token guard prevents claiming on-behalf drafts as a vendor). Rebuild and replace the complete `dist/`.

Standard Approval auto-completes only Buyer when the recorded inviting buyer submits on behalf; SCM/Finance remain pending according to the matrix. If all downstream stages are skipped, submission goes directly to reconciliation. Direct To Reconciliation is unchanged. Test expired drafts, another buyer, revoked company access, private uploads, Save Draft/Continue and ordinary invitation links before Production.

On-behalf verification: 24 focused handler/shared-function tests and 19 KYC/reconciliation regressions passed. Signed-in browser checks with fictional stubbed responses exercised Start Revalidation, Save Draft, reload, Continue Revalidation, return to the Existing Vendor tab, and both original invitation dialogs. No live vendor records or documents were created by these checks. Live SAP lookup, private upload authorization and authenticated submission still require Quality verification. The connected functions were deployed; the tool-supplied preview session was rejected by live function authentication, so deployment alone is not proof of an authenticated live transaction.

## SAP Lookup autofill update

The active API name is now **Existing Vendor Details**. Both existing-vendor dialogs support code-first Lookup, Vendor Name autofill and accessible Company selection using the supplied `VEND_NAME`, `COMP_CODE` and `COMP_NAME` response. Deploy `manage-existing-vendor-invitations`, `manage-existing-vendor-reconciliation` and `_shared/existing-vendor.ts`, then replace the complete frontend `dist/`. No migration is required.

Verification: 18 Deno shared tests passed, including the exact summary/detail bodies and supplied sample; five invitation handler tests covered code-first lookup, preferred/multiple companies and denied access; seven on-behalf KYC handler tests passed separately. Both deployed functions passed Deno type-checking and returned 401 to the invalid preview tool token rather than a startup error. Signed-in browser checks with a controlled SAP response confirmed autofill in Invitation and On Behalf, clearing after a code change, disabled creation for stale data and no page errors. These checks created no vendor records. Live Quality SAP connectivity and response verification remain pending.

## Proxy configuration and diagnostics update

The active **Existing Vendor Details** configuration now has the same middleware connection settings as **Tenants From SAP**. If either its middleware URL or proxy secret is later omitted, the backend fills only the missing setting from another active proxy configuration; the Existing Vendor Details endpoint and credentials remain unchanged. Deploy `manage-existing-vendor-invitations`, `manage-existing-vendor-reconciliation` and `_shared/existing-vendor.ts`, then replace the complete frontend `dist/`. No migration is required.

The invitation, on-behalf and invitation-action popups now read the backend JSON error response instead of showing only the generic non-2xx SDK message.

Verification: 34 focused frontend/backend tests passed, including missing-proxy fallback behavior and specific JSON error extraction. A fresh signed-in browser Lookup reached the deployed function and middleware and displayed the actual middleware error in the toast with no page errors. The middleware returned HTTP 502 because its connection to the configured SAP host timed out (`ETIMEDOUT`), so successful live autofill remains blocked by the middleware-to-SAP network path, not by the missing portal configuration. No invitation was created during this check.

## Shared Vendor Registration Form update

Existing Vendor Invitation and Create Vendor now render the same full `VendorRegistration` form as New Vendor Onboarding. Existing Vendor Code and Existing Vendor Name are read-only and come from the authorized revalidation/SAP record. The complete form and custom-step values remain in `existing_vendor_revalidations.vendor_submitted_data`; documents remain in `existing_vendor_documents` and the private `existing-vendor-documents` bucket. The existing-mode adapter never writes New Vendor `vendors`, `vendor_documents`, `vendor_validations` or approval records.

Apply `drizzle/migrations/0008_add_existing_vendor_registration_identity.sql`; the deployment script copies it as `20261216092000_add_existing_vendor_registration_identity.sql`. It adds and backfills `existing_vendor_code` and `existing_vendor_name`, then widens the Existing Vendor document-type allowlist for the shared form. Existing access policies are unchanged.

Deploy `manage-existing-vendor-invitations`, `manage-existing-vendor-revalidation`, `manage-existing-vendor-reconciliation`, `sync-existing-vendor-sap`, `_shared/existing-vendor-registration.ts` and `_shared/existing-vendor-reconciliation.ts`. Replace the complete frontend `dist/`. Verify both entry links, read-only identity values, full-form draft/resume/submission, legacy draft hydration, clarification restrictions, Direct To Reconciliation, Standard Approval, nested reconciliation values, private downloads and New Vendor regression behavior.

Verification: 45 focused tests passed. A real isolated on-behalf draft saved, reloaded and submitted to `reconciliation_pending`; the database retained Existing Vendor Code `4027159`, Existing Vendor Name `TEST BROK`, the full-form marker and four private document records, with no vendor-user assignment. All test rows and private files were removed afterward. Controlled browser checks also passed for the ordinary invitation link and unchanged New Vendor form, with no page errors. Live Quality SAP/KYC/SMTP/DMS verification and self-hosted deployment remain pending.

## Reconciliation queue, Compare and comments update

The Existing Vendor Reconciliation queue now displays Buyer Company, Invited By, Vendor, Reference Number, GSTIN, Location, SAP Vendor Code, BP Number, Status and Actions. Search covers the added display values. **Compare** replaces **Review** and opens the same field-comparison workbench below the queue. The comments icon opens Process B submission, approval, rejection, clarification and reconciliation comments with actor names, while excluding event details and internal snapshots.

Apply `drizzle/migrations/0009_add_existing_vendor_submission_references.sql`; the deployment script copies it as `20261216101500_add_existing_vendor_submission_references.sql`. It adds a locked first-submission reference using the shared daily counter, backfills submitted records from their original submission dates and leaves unsubmitted drafts blank. Deploy `manage-existing-vendor-reconciliation` with `_shared/existing-vendor-queue.ts` and `_shared/batched-query.ts`, then replace the complete frontend `dist/`.

Verification: 33 focused tests passed. A real isolated draft had no reference; first submission generated `20261216002`, and a later resubmission preserved it. Signed-in browser checks confirmed all ten columns, Compare, reference search, populated and empty comments, and no page errors. A separate unprivileged test account was denied comments access by the backend. All isolated rows, permissions and company assignments were removed afterward. The real submitted record retained reference `20261216001`; no New Vendor source or records were changed. Live Quality SAP/KYC/SMTP/DMS and self-hosted deployment remain pending.

## Shared View Details and document downloads update

The reconciliation Actions column now includes **View Details** beside **Compare** and comments. It opens the existing shared `VendorReviewDialog`, including All Details, Documents and GST Compliance Report, populated through the protected Existing Vendor reconciliation detail action. Existing Vendor Code, Existing Vendor Name and Reference Number appear in All Details; bank values remain masked. The Documents tab uses the existing preview design and enables Download for every authorized Existing Vendor document. It reads only `existing_vendor_documents` and the private `existing-vendor-documents` bucket. Other New Vendor review screens retain their previous download settings.

No database migration or function deployment is required for this update. Include `src/lib/existingVendorReview.ts`, the shared dialog/document components, `src/components/existing-vendor/revalidationApi.ts` and `src/pages/ExistingVendorReconciliation.tsx`; rebuild and replace the complete frontend `dist/` using the normal self-hosted script.

Verification: 23 focused tests passed. A signed-in isolated account opened the real submitted Existing Vendor record, all three tabs and a PDF preview, then downloaded the selected PDF with its original name and the expected 36,474 bytes. Compare and comments remained functional. A separate unprivileged account was denied both detail and private-file access. A populated New Vendor review still used New Vendor storage, showed no Existing Vendor identity fields and retained its existing hidden Download controls. No page errors occurred, all temporary roles/company assignments were removed, and the real record and five documents remained unchanged. Quality/Production deployment is still required.


## SAP email and dedicated comparison screen (29 December 2026)

Lookup displays `SMTP_ADDR` in the SAP Master Data card and fills Vendor Email for each successful vendor lookup. The recipient remains editable. Summary requests remain `{ VEND_CODE: <entered code>, LINK_GET: "X", DETAIL_GET: "" }`.

Compare opens `/existing-vendor/reconciliation/:id`, calls the authenticated `compare` action and resolves the vendor code and company from the authorized Process B record, never a browser-supplied SAP code. The configured Existing Vendor Details API receives `{ VEND_CODE: <record code>, LINK_GET: "", DETAIL_GET: "X" }`. Back to Queue returns to the existing reconciliation queue. The visibility boundary applies to this page too.

The detail mapper reads `taxnumxl` as GSTIN, `idnum2` as Udyam number, and `msme` as category (only a legacy UDYAM-prefixed value can serve as a number). Contact, address, account-holder and classification fields are shown separately as information, not new approval gates. Original response data remains in `raw`; bank account and IFSC comparison values stay masked.

The screen shows matched/different/not-verified/resolved counts, resolution progress, baseline/current SAP/submitted/KYC columns, differences and existing review actions. A SAP failure or cached fallback shows a retry notice instead of a stale comparison. Fresh comparisons retain decisions for unchanged review fields; changed review values on editable records clear stale decisions with an explicit notice and audit event. Closed/clarification records are viewed without changing historical snapshots or decisions. The existing explicit Refresh SAP Snapshot action still clears decisions. Existing bank second-review, mandatory comments, SAP/DMS and New Vendor behavior remain unchanged.

### Quality/Production rollout

Back up the working frontend `dist/` and deployed functions first. Build the complete frontend with that environment's existing settings; replace `dist/` as a whole, preserving nginx-readable permissions. Copy the updated function folder and **all `_shared/` dependencies**, retaining the self-hosted main worker entrypoint. Deploy `manage-existing-vendor-reconciliation` and the existing functions importing `_shared/existing-vendor.ts`: `manage-existing-vendor-invitations`, `process-existing-vendor-approval`, `sync-existing-vendor-sap`, `send-existing-vendor-invitation`, `sync-existing-vendor-dms`, `claim-existing-vendor-invite`, `list-existing-vendor-approvals`, `manage-existing-vendor-revalidation`. Recreate/reload the function workers using your established deployment procedure. **No new database migration is needed.** Do not overwrite environment credentials or deploy a hardcoded private SAP URL from another environment; configure the active Existing Vendor Details endpoint for Quality's reachable SAP service.

Verify summary email and a second lookup, exact detail request for the clicked vendor, correct GSTIN/Udyam, masked bank comparison, decisions/second reviewer, error/retry, Back to Queue, direct-link hidden mode and unchanged New Vendor flow. Rollback restores the backed-up frontend and function sources; no schema rollback is required.

Verification: 60 focused frontend/handler/shared-runtime tests passed. Controlled signed-in Chromium checks covered email display and replacement across lookups, separate Compare navigation, masked account mismatch, comments/readiness gating, SAP error/retry and administrator-hidden direct links without process calls. These used isolated responses and created no invitations or vendor records. Real private-network SAP requests, Quality/Production deployment and full authorized reconciliation remain pending there.

## Vendor Data / Vendor DMS tabs

This follow-up is frontend-only. Build and replace the complete `dist/` with the Quality/Production environment settings after backing up the working version; do not overwrite credentials. No additional migration or function deployment is needed for the tabs. The earlier live comparison functions must already be deployed.

Vendor Data separates SAP/vendor Matched, Different and Missing Data from saved KYC verification and review resolution. Verify opens saved field evidence only; it never runs KYC, accepts a change or resolves a difference. Bank masking, independent second review, required comments and existing reconciliation eligibility remain unchanged.

Vendor DMS allows current-document selection across pages, Select All and Clear Selection; previous versions remain viewable/downloadable but cannot be selected. Selection survives tab changes, and refresh removes selections no longer current. Preview/download use private Process B storage. Sync Selected Documents remains disabled pending the supplied API contract; the existing send-all action is not exposed as a substitute. Existing DMS functions and historical status remain unchanged.

Verification: 36 focused tests passed. Controlled signed-in Chromium checks exercised equal values with missing KYC, changed invitation SAP, missing evidence, read-only Verify, Accept/Retain/Clarify with comments, bank pending second review, selection across pages/tabs, refresh cleanup, image preview/rotation, nonempty downloaded PNG, denied-file feedback and hidden-mode blocking without comparison calls. All service responses and vendor details in these checks were fictional; real private-file authorization and Quality/Production rollout remain pending. Rollback restores the backed-up `dist/`.

The selected-document integration waits for endpoint/authentication and request/response samples, including partial-success and completion rules. Provide private credentials through Secrets, never chat. A later server change must send only authorized current selected documents and require explicit SAP confirmation before recording success; a successful subset must not automatically complete the entire application.

## Simple acknowledgement, E references and All Existing Vendor (29 December 2026)

This section supersedes the old daily Existing Vendor numbering and visible Accept/Retain review controls above. Existing tickets retain their issued references. Future first submissions use the separate portal-wide sequence `E00001`, `E00002`, etc.; resubmission keeps the reference. New Vendor numbering is unchanged. Sequence gaps are normal and numbers beyond E99999 are not truncated.

The **All Existing Vendor** page at `/existing-vendors` uses the security-invoker `existing_vendor_review_summary` view. Search/filter/count/page reads execute under the signed-in user's existing row access, with an additional `existing_vendors` screen gate. That screen inherits reconciliation access only when no explicit setting exists; an explicit denial wins. An explicit grant does not broaden record or file access. Compare requires reconciliation permission; list and View Details do not call SAP.

Verification uses matching saved PAN/bank and applicable registered GST/MSME identifier evidence. Missing/failed evidence is Pending. Explicitly unregistered GST/MSME does not block aggregate verification. The current international registration adapter does not save this KYC evidence contract, so international records stay Pending rather than inventing a successful verification. Row-level name evidence remains distinct from aggregate identifier verification.

Acknowledgement requires an open reconciliation record, reviewer screen/record access, a remark and the current saved comparison version. `acknowledge_existing_vendor` records the signed-in actor, time, remark and reviewed identity atomically with its event. Duplicate requests do not duplicate the receipt. SAP, submitted-data or saved-KYC changes invalidate it. It never marks KYC passed, reconciles, chooses SAP values or sends data. The Event Timeline card is removed, but audit history and comments remain. Existing server decision/update methods and independent bank-review safeguards remain unchanged and are not called by this simplified screen.

DMS shows the recorded overall Synced/Pending and conservative per-file statuses. Historic aggregate document counts cannot prove individual versions synced. A per-file success requires an explicitly successful event identifying its document ID and path after its upload. Existing sync functions are not changed to manufacture that evidence. New/replaced/unconfirmed files remain Pending. Selected-document sending remains disabled until the API contract is supplied.

### Exact rollout files

1. Back up the working frontend `dist/`, deployed `manage-existing-vendor-reconciliation/`, its `_shared/` dependencies and the database using your established self-hosted backup procedure. Keep environment settings/private credentials unchanged.
2. Apply **only these new migrations**, once, in this order, using the established self-hosted migration runner:
   - `drizzle/migrations/0015_existing_vendor_simple_review_and_references.sql`
   - `drizzle/migrations/0016_existing_vendor_review_list_access.sql`
   Both require the previously deployed Process B schema. Do not rerun historical migrations manually. The latest deployment script copies these as `20261229144000_existing_vendor_simple_review_and_references.sql` and `20261229144300_existing_vendor_review_list_access.sql`.
3. Reload the Data API schema after application: `NOTIFY pgrst, 'reload schema';` through your existing SQL administration connection.
4. Deploy `supabase/functions/manage-existing-vendor-reconciliation/index.ts` with the complete existing `_shared/` directory. Keep the main worker entrypoint and recreate/reload function workers by the established procedure. No other function source changes are required.
5. Build the complete frontend with Quality/Production's existing settings and replace `dist/` as a whole, keeping nginx-readable permissions. Updated frontend sources are:
   - `src/App.tsx`
   - `src/pages/AllExistingVendors.tsx`
   - `src/pages/ExistingVendorReconciliation.tsx`
   - `src/pages/RolePermissions.tsx`
   - `src/components/layout/Sidebar.tsx` and `MobileHeader.tsx`
   - `src/components/admin/CustomRolePermissionsMatrix.tsx`
   - `src/components/ui/paginated-records.tsx`
   - `src/hooks/useScreenPermissions.tsx`
   - `src/lib/existingVendorAvailability.ts` and `existingVendorReconciliation.ts`
   - regenerated `src/integrations/supabase/types.ts` (do not edit it manually).
6. Check first submission/resubmission, old ticket references, both list permission choices, search/filter/pages, Compare/Back, review remark/acknowledgement, refreshed-data invalidation, saved verification, DMS Pending and hidden-screen configuration. Never create a real SAP transaction merely to test acknowledgement.

### Rollback

Restore backed-up frontend and function sources first. The migrations are additive except replacing the Existing Vendor allocator and adding an explicit list fallback to the screen helper. Leave new columns/view/receipt history in place for safe frontend rollback. Do **not** drop them or renumber issued E references. If numbering must revert, restore the prior allocator definition in a separately reviewed forward migration; issued references still remain frozen. Restore the previous screen-helper definition only if required. Never restore the entire database over new business submissions just to undo presentation changes.

### Retained verification

Focused Bun tests cover matching/failed/missing/applicable KYC, version-specific DMS evidence, PAN labels, visibility, existing bank decisions and acknowledgement input/refusal. The isolated PostgreSQL suite applies both actual migrations plus the original New Vendor trigger, then exercises first submission/resubmission/legacy numbering, large references, concurrent allocation, required remark, stale comparison, duplicate receipts, invalidation, screen denial, RLS and closed/unauthorized callers. Run it with `nix shell nixpkgs#postgresql -c bash supabase/functions/manage-existing-vendor-reconciliation/test-review-db.sh`; it creates and removes a local fixture database and must never be pointed at Cloud or a deployed environment.

Controlled signed-in Chromium checks cover simplified comparisons, saved evidence, review/remark requirements, stale acknowledgement failure, saved acknowledgement, DMS selection/status, cap-safe list pages/filter/search/details/Compare return, explicit screen denial and hidden-mode no-call behavior. Fictional responses are used; real Quality/Production workflow/private SAP verification remains pending self-hosted deployment and access.


## Saved review preview and scoped visual improvements (29 December 2026)

All Existing Vendor now offers View only. It opens the saved reconciliation presentation within `/existing-vendors?view=<id>`, retaining list search, filters and page on return. The preview calls the existing authenticated `detail` action only, using a separate query cache from live Compare. It displays Current SAP, Vendor Submitted Details, all nineteen field receipts, reviewer remarks, saved KYC evidence, overall acknowledgement and document-version DMS statuses. Missing saved comparison is explicitly labeled; preview cannot acknowledge, refresh SAP, select or send DMS documents. Authorized document preview/download remains available. This is a view of current saved review data, not a new historical-version archive.

Valid saved acknowledged rows are light green and display Acknowledged/reviewer/date/remark instead of a repeat Acknowledge button. Pending rows retain existing editable-review rules. Icon actions use local native tooltip triggers with explicit mouse/focus handling and high-contrast labels, without changing the shared portal Button. The expanded sidebar is 208px on the queue/detail/list screens only; other screens remain 256px and collapsed width remains 68px. Buttons on the affected screens use a blue-to-green gradient, with disabled and destructive states kept distinct.

This follow-up is frontend-only: back up the working `dist/`, build with the target environment's existing settings and replace the complete `dist/`. No new migration, function deployment or secret change is required. Existing Process B schema, the earlier nineteen-field review migrations and the reconciliation detail function must already be deployed. Changed app sources: `src/pages/AllExistingVendors.tsx`, `src/pages/ExistingVendorReconciliation.tsx`, `src/components/existing-vendor/CompactActionButton.tsx`, `src/components/layout/AppLayout.tsx`, `src/components/layout/Sidebar.tsx`, `src/lib/existingVendorReconciliation.ts`, and `src/index.css`. Rollback restores the backed-up frontend only.

Controlled Chromium checks use fictional vendors, document responses and screen grants without changing live records or account permissions. Check View-only actions, retained filters/page, nineteen field receipts, no repeated acknowledgement button, matched/discrepancy review, saved evidence, DMS version status, absent-comparison and error/retry states, and confirm every preview request is `detail` only. Real Quality/Production rollout and authorized records/private SAP remain separate checks requiring self-hosted access; DMS sending still awaits the API contract.

Final verification: 34 focused review/visibility tests passed; controlled browser checks passed for action hover/focus, tooltip contrast, green saved receipts without repeat acknowledgement, required discrepancy remarks, read-only nineteen-field review, saved KYC/document preview, per-version DMS, no comparison or mutation requests from preview, retained search/page, missing data and retry, narrow screens, sidebar collapse and unchanged 256px sidebar outside the targeted screens. The real preview account is denied All Existing Vendor; full populated checks used simulated permission responses. Build OK.
