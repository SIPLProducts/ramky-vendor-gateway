# Roadmap

- [x] Add sliding blue-to-teal selected-tab highlight only in All Existing Vendor saved preview. Controlled signed-in Chromium checks passed for View, both selected states, sliding motion, keyboard focus, reload, mobile fit, reduced motion, saved-detail-only reads, Back and unchanged editable Reconciliation tabs; 41 review regression tests passed. Fictional records and browser-only permission responses; live permissions and records unchanged.
- [x] Improve tab label readability and roll the shared blue-to-teal selected highlight across application tab rows. Passed controlled signed-in Chromium checks for saved review, approval stage/queue tabs, invitations, SAP/DMS and seven-tab configuration; verified user-size/mobile layouts, keyboard/reload, exact indicator placement and reduced motion. All 53 review/approval regression tests passed; fictional responses only, no live approvals or SAP/DMS sends.

- [x] Add Existing Vendor pending/waiting approval tabs, continuous year-prefixed submission references and Revalidate Vendor button. Converted three short E references while preserving older numeric references; deployed both approval functions. Passed 85 focused Bun tests, isolated PostgreSQL rollover/conversion/concurrency checks, deployment-dependency Deno compilation and controlled signed-in Chromium checks.
- [ ] Roll out year-reference and approval-tab changes to self-hosted Quality/Production and verify real multi-user stage progression; awaits authorized server access.

- [x] Retire Clarification Pending for all Existing Vendors. Applied migration 0020, migrated the only affected record with audit history, blocked future retired statuses, removed active UI/API/edit paths and staged both self-hosted rollout paths. Passed 77 focused tests, isolated PostgreSQL migration plus nineteen-field/overall-save checks and controlled browser save/reload/DMS-unlock checks. Preview account lacks real record review access; no real acknowledgements or SAP uploads performed. Self-hosted rollout awaits server access.

- [x] Save SAP detail idnum on Compare and show it as Reference Number only in Existing Vendor Reconciliation, blank before Compare; preserve the E submission reference and other screens. Verified focused tests and controlled Chromium blank/compare/return/reload/search plus unchanged All Existing Vendor, preview and Excel. Lovable Cloud function deployed; real SAP comparison and self-hosted rollout remain unverified.

- [x] Store Existing Vendor Ref Number as the same first-submission reference, show both reference columns in Existing Vendor and All Existing Vendor, and correct submission confirmations and Excel. Applied migration 0019 and deployed queue function; verified saved live references, 66 focused tests, isolated PostgreSQL first-submit/resubmit/legacy/concurrency rules, and controlled Chromium queue/comparison/list/preview/download/confirmation checks. Live requesting account queue is empty; controlled samples required. Quality/Production rollout waits on self-hosted access; both installers stage the new migration atomically for existing Process B installations.

- [x] Add the SAP-style Vendor DMS result popup and send clean original filenames without storage UUID prefixes. Passed 55 focused Bun tests, 4 real Deno transport tests, Deno compilation and controlled Chromium success/error/retry/completion popup checks at desktop/mobile sizes. Stored files and confirmation paths unchanged; New Vendor sender unchanged. No real SAP uploads or existing SAP renames performed; Quality/Production rollout awaits self-hosted access.

- [x] Unlock Existing Vendor DMS after all nineteen fields and overall acknowledgement without a separate Reconciled transition. Passed 50 focused tests covering eligibility, blocked approvals, partial/final sync and queue completion; real signed-in Chromium check enabled Sync for 20261216001 after document selection and blocked it when selection cleared, without sending documents. Build OK; sync function deployed. Real SAP upload and self-hosted rollout remain unverified.

- [x] Enable selected Existing Vendor DMS uploads using the existing API with separate Process B persistence and strict all-current-file completion. Passed 57 focused regression tests, 4 real Deno transport tests, real Deno startup/CORS and controlled Chromium checks for selection-only, failed retry, partial/final sync, queue removal and saved preview. Function deployed; real SAP document upload and self-hosted Quality/Production rollout await an approved test and server access.

- [x] Add branded All Existing Vendor Excel export with one row per vendor, paired saved SAP/submitted values, full filtered pagination and access-safe reads. Verified 11 fictional records across capped pages, completed record retention, filters, denied/empty feedback, embedded Ramky logo, gradients, status fills, masking, text identifiers and frozen headers/identity columns; inspected LibreOffice-rendered workbook sections. Real Quality/Production rollout awaits self-hosted access.

- [x] Refine Existing Vendor font weights and move long section instructions onto white surfaces. Passed 31 focused tests and controlled Chromium queue/review/DMS/saved-preview checks at 943/1084/1280px, 400 help text, 500 section/table headings, sidebar font equality and help-text contrast. Saved review rules unchanged; fictional records only.

- [x] Show Approval Route and Vendor Data/DMS progress in Reconciliation Queue; exclude completed records while retaining All Existing Vendor history. Passed 31 focused tests and controlled Chromium route/search/refresh/completion/All Existing Vendor checks with fictional records. Reconciliation function deployed; no live record status changes.

- [x] Hide Acknowledged On in field tables/saved previews and correct scoped action-colored button hover/focus while preserving saved dates, primary gradients and disabled Sync. Passed 27 existing review tests and controlled Chromium checks of hidden headers/cell alignment, saved preview, red Clear Selection, blue View, teal Download and white hover/focus text with unchanged selection cleanup. Fictional records only; build OK.

- [x] Match Existing Vendor font to sidebar, move KYC provenance/comparison into concise info only, and separate field reviewer/date/remark columns in editable and saved reviews. Passed 27 existing review tests and controlled Chromium checks with fictional saved records, sidebar/font equality, hover/focus/click info, separate columns, pending dashes and read-only preview at 943/1280px; build OK.

- [x] Tighten Existing Vendor review tables, add saved KYC Pending information and explain status-disabled acknowledgement without changing review access. Passed 27 existing review tests and controlled Chromium checks with fictional records at 943, 1280 and 1750px widths; build OK.

- [x] Add inline saved KYC details and separate PAN/MSME/bank name rows, MSME Yes/No display, preserved nineteen acknowledgements, action-specific colors and gradient headers. Passed 36 focused tests and controlled signed-in browser checks using fictional data and simulated screen permissions. Quality/Production rollout and original-provider-response verification await self-hosted access; DMS API remains pending.

- [x] Add All Existing Vendor saved read-only review preview, remove Compare, fix icon hover/focus tooltips, green acknowledged rows without repeat buttons, narrower scoped sidebar and blue-to-green buttons. Passed 34 focused tests and controlled Chromium saved-only request, reviewer/remark, evidence/document preview, completion, error/retry, pagination/filter return, desktop/mobile and sidebar isolation checks; build OK. Real account cannot access All Existing Vendor, so populated checks used fictional responses and simulated screen permissions without live data changes.
- [ ] Roll out saved review preview and visual refinements to Quality/Production and verify real authorized records; awaits self-hosted access. Real SAP sending remains unverified; API integration is complete.

- [x] Refine Existing Vendor single-line names/full-value tooltips, eight-column queue, smaller typography and short desktop/mobile navigation label. Controlled browser checks passed for four sizes, hover/focus tooltips, search, pagination and actions; 19 review-rule tests passed. All Existing Vendor checks used simulated access, with real permissions unchanged.

- [x] Compact Existing Vendor queue, comparison and All Existing Vendor layouts with readable smaller text, tight search/filter toolbars and named action icons. Passed 19 review-rule tests and controlled browser checks for four viewport sizes, search, refresh, pagination, dialogs, evidence and disabled DMS. Real account cannot access All Existing Vendor; its layout was checked with simulated permissions and vendor responses.

- [x] Add nineteen-field Existing Vendor acknowledgement, required discrepancy remarks, Contact/Address/Classification review, and completion only after Vendor Data Verified plus confirmed DMS. Applied migrations 0017/0018; 19 frontend, 12 reconciliation, 4 DMS and isolated PostgreSQL tests passed.
- [ ] Roll out field acknowledgement and completion gating to Quality/Production and verify real authorized records; awaits self-hosted deployment/access. Real SAP sending remains unverified; API integration is complete.

- [x] Add E-prefixed first-submission references, persistent review-only acknowledgement, simplified comparison/DMS status and a caller-scoped All Existing Vendor list. Applied migrations 0015/0016 and deployed reconciliation; old references and New Vendor numbering preserved.
- [x] Verify numbering/concurrency, acknowledgement/access, verification/DMS statuses and browser navigation; documented exact self-hosted files and safe rollback. Isolated PostgreSQL tests and 56 focused Bun tests passed; controlled signed-in browser checked simple review, DMS and list pages/filters/access.
- [ ] Roll out simple acknowledgement/E references/All Existing Vendor to Quality/Production and check real authorized records and private files; awaits self-hosted deployment/access.

- [x] Add Vendor Data/Vendor DMS tabs, separate match/KYC/review indicators, saved-evidence Verify and current-document selection. Passed 36 focused tests and controlled signed-in browser checks for comments, decisions, bank pending review, pagination/selection cleanup, private preview/download, denied-file feedback and hidden-mode blocking. No server or schema changes.
- [ ] Verify these tabs against real Quality/Production accounts and files; awaits self-hosted deployment/access. Controlled checks used fictional responses and made no live review decisions.
- [x] Implement selected-document DMS sending using the existing DMS contract; selection alone never calls SAP.

- [x] Display SAP email in Existing Vendor lookup, map supplied detail fields correctly and open a dedicated live-SAP comparison screen. Passed 60 focused tests, real Deno compilation and controlled signed-in comparison/email/error/visibility checks; preserved New Vendor and review safeguards. Deployed all nine shared-mapper functions to Lovable Cloud and documented frontend/functions-only rollout.
- [ ] Verify live SAP comparison and email autofill in Quality/Production; awaits self-hosted access and reachable SAP services.

- [x] Add saved Existing Vendor screen/API-entry visibility switch under Screen Config. Preserved server behavior/authorization and hidden permissions; passed 40 regression tests and controlled signed-in Chromium save/reload, desktop/mobile, direct-link/no-process-call, API list/export/edit, invitation/audit/role, permission and error-retry checks. Build OK; documented frontend-only rollout.
- [ ] Verify a real administrator save and environment-specific Quality/Production rollout of the visibility setting; controlled browser saves used isolated responses and did not change live configuration. Awaiting authorized self-hosted access.

- [x] Withdraw only the temporary Existing Vendor pause: enabled matching screen/server controls, applied migration 0014 removing only three temporary storage blocks, deployed all nine functions plus generic claim. Passed 36 focused Bun tests, 11 Deno authorization/process tests, typecheck, restored registration browser check and nine live invalid-caller checks; later updates retained.
- [ ] Roll out Existing Vendor restoration to Quality/Production and verify authorized documents/SAP/KYC/email/DMS end-to-end; awaits self-hosted access and working test services. Follow docs/EXISTING_VENDOR_REVALIDATION_DEPLOYMENT.md.

- [x] Add name-independent custom-role Data Scope and scoped read-only Dashboard/details/documents/comments. Applied two Lovable Cloud migrations, inspected all 18 restrictive table-write policies and six scoped table-read policies, passed 38 regression tests and controlled Chromium create/save/both-scope/detail/document-list/comment checks. Build OK; isolated fixtures removed; self-hosted rollout documented.
- [ ] Verify effective authenticated read/write restrictions and real private-file preview with a dedicated reader account in Quality, then deploy to Production. Awaiting self-hosted server access and an authorized reader/admin account; the requesting preview account is redirected away from User Management, and the agent SQL read connection cannot execute authenticated-only helpers.

- [x] Tighten six selected audit/role/company-membership access findings, retaining self access and authorized administration. Live policy inspection and rescan confirm blanket rules removed; focused regression guards retained.
- [ ] Resolve four selected profile/approval-directory/email-config findings after confirmation of the intended staff audience and email administrators; hold workflow-sensitive restrictions until answered. Leave all unselected findings untouched.

- [x] Change shared Aadhaar linkage display to Not verified unless confirmed and use PAN-aware upload labels. Passed 17 PAN/document-retention tests and controlled Chromium checks for saved false/null/true and non-P PANs with progression enabled; build OK. Saved data and workflow rules unchanged. Self-hosted deployment awaits the user's rollout.

- [x] Historical temporary pause (withdrawn on 28 December): paused all Existing Vendor screens, direct links, server actions and document writes; preserve records/permissions. Passed 47 focused tests, controlled signed-in desktop/mobile checks and live 503 checks on all nine functions. Closed generic New Vendor token/on-behalf bypass, deployed the generic claim guard, and documented self-hosted rollout. Quality/Production rollout still requires server access.

- [x] Add the shared View Details dialog to Existing Vendor Reconciliation, using Process B data/storage and per-document preview/download. Passed 23 focused tests; verified all tabs, real 36,474-byte PDF download, Compare/comments, denied detail/file access and unchanged populated New Vendor dialog/download permissions. Removed all temporary access and documented frontend-only self-hosted rollout.

- [x] Add Existing Vendor Reconciliation buyer/reference/GSTIN/location columns, Compare action and protected comments history. Applied first-submission locked references and backfill, deployed reconciliation, passed 33 focused tests, and verified real isolated columns/search/Compare/populated/empty comments plus denied access; all test data was removed and self-hosted rollout was documented.

- [x] Reuse the full Vendor Registration Form for Existing Vendor Invitation and Create Vendor, with auto-populated existing_vendor_code/existing_vendor_name, separate revalidation storage and unchanged New Vendor behavior. Applied schema, deployed four connected functions, passed 45 focused tests, verified a real isolated on-behalf save/reload/submit to reconciliation_pending with four private documents and stored identity values, then removed all test records/files; controlled invitation and New Vendor browser checks passed with no page errors.

- [x] Repair Existing Vendor Details proxy configuration, add an active-middleware fallback, and surface specific lookup errors; 34 tests passed, functions deployed and signed-in error display verified. Live autofill remains blocked by the middleware-to-SAP connection timeout tracked below.
- [x] Add Existing Vendor Create Vendor on behalf, secure draft/document access and buyer-aware approval routing.
- [x] Add code-first Existing Vendor Details lookup with Vendor Name and accessible Company autofill; keep reconciliation detail refresh separate.
- [x] Verify request bodies, sample response mapping, company access, both dialogs and regressions; deploy the invitation and reconciliation functions and update self-hosted rollout.
- [ ] Verify live invitation/on-behalf SAP lookup, private document upload and authenticated submission on Quality; the signed-in preview reached middleware but SAP connect timed out, so restore the middleware-to-SAP network path and provide self-hosted server access.

- [x] Add isolated existing-vendor schema, private storage policies and inherited process permissions.
- [x] Add New Vendor/Existing Vendor invitation tabs, SAP lookup and per-invitation approval routing.
- [x] Add the standalone vendor KYC revalidation page with draft, verification and submission.
- [x] Add User Management process access, separate approval queues and the SAP reconciliation workbench.
- [x] Run focused regressions, deploy connected functions, automate private-bucket provisioning and document self-hosted rollout in docs/EXISTING_VENDOR_REVALIDATION_DEPLOYMENT.md.
- [ ] Verify Existing Vendor Revalidation with live Quality SAP/KYC/SMTP/DMS and deploy to self-hosted Quality/Production; blocked by unavailable destinations and server access.

- [x] Pin the Finance queue SDK to a release exporting CORS; 2 real-runtime startup/auth tests and 12 approval/query regressions passed, connected function deployed and responded 401 (not startup 502), preview build OK, and Production asset checks documented. Production deployment/account verification remains blocked below.

- [x] Add 90° clockwise image preview rotation without modifying saved files; verified all four orientations, full-image framing, and close/reopen reset on an authenticated saved vendor image. Eight combined tests passed; build OK. PDFs and download permissions unchanged.

- [x] Add shared, accessible pagination and boundary tests; five tests and 15 assertions passed.
- [x] Apply independent pagination to growing Dashboard, users/login history/roles, reports, SAP/DMS/closed records, scheduled checks, verification vendors, stage approvals, API logs/providers, buyer mappings, tenants, SAP master/config, and email lists. Preserve full arrays for exports/selections; clamp existing Vendor List, Invitations, Audit Logs, and GST pagers. Fixed detail/editing matrices and selection popovers remain unpaged.
- [x] Verify signed-in navigation/page sizes on populated Users, Vendor List, Audit Logs, Invitations, and GST; verify user search empty/reset flow and report/SAP/scheduled controls. Build OK. Some approval/admin lists have insufficient records or lack account access for populated navigation checks; self-hosted deployment not performed.

- [x] Display Dashboard Status as Role (Person Name) and enable document downloads beside View in SAP Duplicate & Closed details only; build OK and diff check passed. Live populated-screen/download verification blocked by the requesting account being redirected to registration with Access Denied.

- [x] Place dashboard responsible names above role/status badges, preserving nowrap and compact spacing; build OK. Populated UI verification blocked because the requesting account is redirected away from Dashboard.

- [x] Compact dashboard table: removed visible Vendor Email, kept names unwrapped beneath role/status, and verified 22 signed-in applications at 1180px with horizontal scrolling for overflow; build OK.

- [x] Display responsible names for all dashboard approval stages and eligible SAP Team members, with clear missing-assignment/lookup messages; deployed and verified signed-in lookup, SCM name, skipped-stage and missing-assignment labels.

- [x] Require explicit SAP DMS success confirmation; reject empty/error responses without changing documents or marking vendors synced.
- [x] Verify DMS confirmation regressions and the uploaded response; document self-hosted rollout and deploy the function to the connected backend.
- [ ] Verify DMS confirmation with live Quality SAP and deploy to self-hosted Quality/Production; blocked by unavailable test destination/server access.

- [x] Send empty SAP location in single/bulk payloads without changing State, region, or address lines.
- [x] Show routed approver names beneath dashboard Status, including search/export; verified with an existing SCM CO application in the signed-in UI.
- [x] Correct rejection notification application references and validate the changes with focused tests; updated functions deployed to the connected preview backend.
- [ ] Verify real rejection-email delivery and single/bulk SAP requests in Quality; blocked by unavailable test mailbox/SAP destination, and no real rejection or SAP transaction was performed.

- [x] Make password-reset email links stay on the requesting DEV, QA, or PROD portal.
- [x] Verify recovery tokens inside the Reset Password page.
- [x] Validate the updated flow and document the required self-host deployment.
- [x] Remove the legacy authentication-host fallback from password-reset emails.
- [x] Support older self-hosted authentication responses without exposing their configured hostname.
- [x] Stop deployments when the current direct-portal password-reset function is missing.
- [x] Match the vendor registration opening screen to the supplied split-screen reference and use the uploaded Ramky collage.
- [x] Add CEO Office skip functionality to the Approval Matrix and approval routing.
- [x] Add a safe Production database-authentication repair and deployment drift protection.
- [x] Add and enforce the missing self-hosted CEO Office skip migration.
- [x] Remove Credit Period Expected and standardize Material Group/Vendor Category requirements.
- [x] Stop vendor emails on registration submission and SAP Sync while preserving buyer notifications.
- [x] Restore buyer registration and downstream rejection emails, and preserve buyer-rejection emails to vendors.
- [x] Permanently preserve KYC provider grants, expose safe lookup failures, and add self-hosted OCR readiness checks.
- [x] Restore GST filing history and saved self-declarations when reopening vendor registration for editing.
- [x] Persist PAN–Aadhaar linkage as a definite boolean after every successful PAN Comprehensive response.
- [x] Isolate GST, PAN, MSME, and Bank replacements while preserving other tabs and re-running non-destructive cross-checks.
- [x] Preserve the previously accepted GST, PAN, MSME, or Bank PDF and tab fields when a replacement fails, showing the attempt error without saving the rejected file.
- [x] Use the latest saved Organization & Contact address in SAP confirmation, normalize only its State, and save confirmed address edits before sync.
- [x] Validate SAP address/state regression cases and document self-hosted deployment requirements.
- [ ] Verify authenticated SAP address save and sync end-to-end in Quality; blocked because the requesting preview account cannot access SAP Sync, and no Quality/test SAP destination is available here.

- [x] Bound dashboard and routed-vendor UUID requests while preserving company/date visibility; wait for role/scoping readiness and display lookup errors.
- [x] Include on-behalf/link-by-invitation vendors in downstream approval queues; preserve configured routing and existing progress; do not mask failed backend lookups as empty queues.
- [x] Run 20 focused regression tests and authenticated dashboard checks (HTTP 200, short requests, no runtime errors); deploy connected functions and document rollout in docs/FINANCE_APPROVAL_FIX.md.
- [ ] Deploy Finance fixes to self-hosted Production and verify Jayavardhan’s populated Dashboard/Finance 2 queue; blocked by unavailable Production server access and denied account-specific sign-in permission.
