# Project Architecture Rules

- Lazy-load ExcelJS only for the branded Existing Vendor workbook so embedded logos and gradient fills do not change existing SheetJS exports or the initial page bundle.

- Resolve non-operational custom-role Dashboard data scope through authenticated SQL helpers, extend SELECT only and enforce restrictive write guards; keep operational scopes and write-authorizing visibility helpers unchanged so read-only access never becomes approval authority.

- Resolve Existing Vendor screen visibility from the saved portal configuration through shared frontend hooks/boundaries; keep it separate from server availability and authorization so hiding screens/API entries never pauses functions or changes records, permissions or New Vendor behavior.

- Keep `vendors.credit_period_expected` as a deprecated legacy column; active application flows must not read or write it, preserving historical data without destructive migrations.
- Enforce Material Group for Vendors in both user interfaces and server-side buyer approval functions; Vendor Category remains optional.
- Use the shared checked function-invocation helper for server-side email calls so nested failures retain their safe response message.
- Treat KYC provider absence separately from backend lookup failures, and verify service-role provider access during self-hosted deployment so configuration errors cannot masquerade as missing providers.
- Hydrate GST filing status from validation history during vendor edits while preserving the newest verification details, because newer validation rows may omit filing data.
- Normalize successful PAN Comprehensive `aadhaar_linked` results so only true stores true and false or null stores false, keeping details and reports consistent.
- Preserve configured PAN request-template options while always overriding `id_number` from validated runtime input, so provider options pass through without permitting hardcoded identity data.
- Keep KYC replacements tab-isolated; a failed attempt never changes saved fields, documents, or status. A first-time GST/PAN/Bank upload whose OCR passed but verification failed keeps only its document; held re-upload files replace saved ones only after successful (manual) verification.
- Share SAP registered-address resolution between the popup, payload builder, and sync function; prefer the saved Organization State, never GST jurisdiction, and persist allowlisted confirmed address edits only after caller-visible vendor and state validation so SAP and saved registration stay consistent.
- Resolve dashboard approval names in batched authenticated lookups for caller-visible vendors using buyer/company routing and skip flags; SAP queue names are all active eligible SAP Team members scoped by their assigned companies (unassigned members retain portal-wide queue access), never an arbitrary owner.
- Use the saved application reference_number in rejection notifications and check vendor lookup errors; never substitute internal IDs or SAP codes because they identify different records.
- Clear SAP location at client and single/bulk server payload boundaries without changing registered State, region, address lines, or location classification.
- Mark DMS synced only after successful transport and explicit all-success SAP message rows; empty responses and missing configuration must fail closed because HTTP acceptance does not prove document creation.
- Make document downloads in the shared vendor review dialog opt-in per caller, so enabling a specific SAP view does not change other review screens or storage authorization.
- Paginate record-list rendering through the shared pagination boundary, never the low-level table primitive; retain full filtered arrays for counts, exports, and bulk actions, and leave fixed detail/editing matrices unpaged.
- Keep document image orientation inside a source-keyed preview component and fit rotated natural dimensions to its viewport; this resets viewing state without rewriting stored files or changing download authorization.- Invitation link opened ≠ submitted; submitted screen requires a linked vendor record (VendorRegistration token flow).
- User Audit Report aggregates per-user vendor, approval, pending-queue and audit-log data client-side under existing RLS, so admins see only what their visibility rules already allow.
- Bundle loader/brand images as local imports, not CDN asset pointers, because on-premise servers serve only dist/ and cannot reach CDN paths.

- Bound and paginate UUID-filtered dashboard and approval queries without removing visibility/date filters; wait for role and scope resolution so proxy URI limits and partial results cannot hide applications.
- Resolve queue and action buyers consistently from linked/latest invitations, then legacy vendor creators, under non-skipped buyer/company routing; preserve existing progress and surface lookup errors rather than reporting an empty queue.
- Pin the Finance queue SDK CORS import to a release exporting that subpath and test startup with real Deno dependencies; mocked handlers cannot detect deployment-time import failures.
- Approval queue, approve/reject action and dashboard choose a buyer's flow with the shared `selectBuyerFlow` rule (single flow governs all companies), so queues never disagree with dashboard approver names.
- Keep Existing Vendor Revalidation records, documents, approvals and audit events separate from new-vendor tables; each invitation selects direct reconciliation or Standard Approval, and Standard Approval reuses the shared buyer/company matrix without writing `vendors` or `vendor_approval_progress`. Both existing-vendor entry points render the shared `VendorRegistration` through the existing-mode persistence adapter; server-side SAP identity fields remain authoritative and shared-form document/KYC writes stay in Process B storage.

- Authorize existing-vendor on-behalf drafts by recorded creator plus current company/process access; never claim a vendor session or overwrite vendor_user_id with the buyer, and auto-complete only that submitting buyer’s Buyer stage.

- Allocate Existing Vendor references from a separate first-submission sequence and keep acknowledgement separate from KYC, reconciliation and SAP/DMS state; identifiers and reviewer receipts must never change New Vendor numbering or grant update authority.

- Gate Existing Vendor completion on all nineteen field acknowledgements plus overall review and confirmed DMS; keep field receipts, KYC, SAP reconciliation and document sync as separate facts.

- Reuse the shared strict DMS response assessor for both vendor processes, while Existing Vendor uploads use selected Process B files and the existing middleware contract; separate persistence prevents New Vendor state changes.
