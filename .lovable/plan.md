# Existing Vendor KYC Revalidation — Isolated Portal Extension

## Objective

Add **Existing Vendor Revalidation (Process B)** beside **New Vendor Onboarding (Process A)** without changing the current new-vendor registration, approval, SAP creation, or DMS behavior.

The inviter will choose the routing for each existing-vendor invitation:

- **Direct To Reconciliation**: submitted KYC goes straight to the SAP reconciliation workbench.
- **Standard Approval**: submitted KYC follows the buyer’s configured Buyer, SCM, Finance and CEO Office workflow before reconciliation.

The radio selector will be labelled **Vendor Type**, with **New Vendor** and **Existing Vendor** options. The database will use a separate process field so the existing domestic/international vendor type is not overloaded.

## 1. Invitations: clear process separation

Add page-level sub-tabs to **Vendor Invitations**:

### New Vendor Onboarding

- Remains the default tab and retains the current invitation table, Create Vendor/on-behalf action, registration link, statuses and actions.
- Existing invitation records are treated as new-vendor invitations.
- The current `/vendor/registration` flow and new-vendor email content remain unchanged.

### Existing Vendor Revalidation

- Lists SAP Vendor Code, BP Number, Vendor Name, Company, Email, Invitation Status, Approval Route, Submission Status and Reconciliation Status.
- Supports search, company/status filters, pagination, copy link, resend/extend and cancellation where the record state permits it.
- Submitted evidence and audit history cannot be removed through invitation deletion.

The invitation dialog will contain a **New Vendor / Existing Vendor** radio selector, defaulting to the active tab. Existing Vendor adds:

- Exact SAP Vendor Code lookup within the selected company.
- Read-only SAP master card: vendor name, BP number, company code, GSTIN, PAN and available contact details.
- Editable invitation email and mobile number.
- Link validity of 7, 14, 30 or 60 days.
- **Approval Route**: Direct To Reconciliation or Standard Approval.
- A secure `/revalidate-vendor?token=...` link; the SAP code is resolved from the invitation rather than trusted from the URL.

SAP lookup failures will show the actual safe error and will not create an invitation with invented master data.

## 2. Separate vendor revalidation experience

Create a dedicated `/revalidate-vendor` page rather than adding Process B conditions to the current registration form.

- Use the same secure invitation claim, email binding, expiry, session cleanup and resume behavior, implemented through separate existing-vendor handlers.
- Show an Existing Vendor KYC Revalidation banner with SAP Vendor Code, BP Number, Vendor Name and Company.
- Provide four focused verification cards:
  - **PAN**: document OCR, PAN verification and PAN Comprehensive status/Aadhaar linkage.
  - **GST**: certificate OCR, GSTIN status and filing information.
  - **MSME/Udyam**: certificate and verification, or a Not Registered declaration.
  - **Bank**: cancelled cheque/bank proof, OCR and penny-drop verification.
- Reuse configured KYC providers and shared presentation/pure validation helpers, but do not use components that write directly to the current `vendors` tables.
- Preserve PDF `use_pdf: true`, exact API-response highlighting, friendly loaders, manual verification fallback and tab-isolated document retention.
- Support Save Draft/resume, declaration, optional submit comments and a final review before submission.
- A clarification return reopens only the requested fields/documents and preserves all other accepted data.

**Direct To Reconciliation** sets the record to reconciliation-pending immediately after valid submission. **Standard Approval** creates a separate existing-vendor approval trail using the selected buyer/company matrix and its skip rules; reconciliation opens only after final approval.

## 3. User Management and identical governance

Keep one set of users, roles, custom roles, companies and approval-matrix assignments for both processes.

### Role Permissions and Custom Roles

Add a **Vendor Process Access** area with **New Vendor** and **Existing Vendor** sub-tabs in both permission matrices:

- `vendor_invitations_new` — New Vendor invitation tab and creation.
- `vendor_invitations_existing` — Existing Vendor invitation tab and creation.
- `existing_vendor_reconciliation` — reconciliation workbench and decisions.
- Existing approval-stage permissions govern both processes when Standard Approval is selected.

Seed the two invitation permissions from each role/custom role’s current `vendor_invitations` permission, including tenant-scoped rows. Seed reconciliation access from `sap_sync`. Missing new permission rows fall back to their legacy permission, so nobody loses access during rollout. Administrators can later separate access deliberately.

### Users and Approval Matrix

- Add New Vendor/Existing Vendor access filters and an access summary to the existing Users view; do not duplicate user accounts or role assignments.
- Keep activation/deactivation, replacement, workload reassignment, custom-role management and tenant scoping common to both processes.
- Mark the current Approval Matrix as applying to both processes. Use the shared buyer-flow selection rule, company scope and skip flags for Standard Approval; do not create a competing matrix.
- Show Direct To Reconciliation invitations in the existing-vendor list without requiring an approval chain, while retaining buyer/company ownership for visibility and audit.

Navigation, mobile menus and server functions will enforce the same permissions; hiding a tab will not be the only access check.

## 4. SAP reconciliation workbench

Add a permission-controlled **Existing Vendor Reconciliation** screen with a paginated queue and a detailed comparison view.

The comparison matrix will show:

| Attribute | SAP At Invitation | Current SAP | Vendor Submitted | KYC Verified | Result | Action |
|---|---|---|---|---|---|---|

- Cover legal/trade name, PAN, GSTIN, MSME, bank account, IFSC and other configured master fields.
- Normalize values before comparison and label **Match**, **SAP Mismatch**, **Change Detected**, **Not Verified** or **Clarification Requested**.
- Mask bank details in lists/logs while allowing authorized comparison.
- Provide **Accept Vendor Data**, **Retain SAP Data** and **Request Clarification** per differing field.
- Require all differences to be resolved before completion; bank/IFSC changes require a second authorized reviewer for maker-checker control.
- Record every decision, comment, reviewer and timestamp in an append-only history.

After reconciliation:

- **Manual SAP update**: record explicit confirmation, SAP reference, user and time.
- **Automated SAP update**: use a separately configured existing-vendor update operation, never the new-vendor BP creation operation.
- Sync replacement documents through a separate DMS operation only after reconciliation.
- Mark SAP/DMS synced only after explicit all-success responses; empty, partial or error responses fail closed and preserve the prior state.

## 5. Separate data and access rules

Add additive schema only; no existing columns, approval rows or vendor records are removed or repurposed.

- **`vendor_invitations`**: add `onboarding_type` (`new_vendor`/`existing_vendor`, default `new_vendor`), optional `sap_vendor_code`, and nullable `revalidation_approval_mode` (`direct_reconciliation`/`standard_approval`). Backfill existing rows as `new_vendor` and validate process-specific values.
- **`existing_vendor_revalidations`**: invitation/company ownership, SAP Vendor Code, BP Number, vendor user, approval mode, current stage/status, SAP invitation snapshot, vendor-submitted values, KYC results, reconciliation decisions, comments and lifecycle timestamps.
- **`existing_vendor_documents`**: separate current and historical document metadata for each revalidation.
- **`existing_vendor_approval_progress`**: separate stage/progress records used only by Standard Approval.
- **`existing_vendor_revalidation_events`**: append-only submission, clarification, approval, reconciliation and sync history.
- **`sap_vendor_master_cache`**: company-scoped SAP vendor master records and full source snapshot, keyed by company/SAP Vendor Code; populated from a configurable SAP master operation with manual refresh/on-demand lookup, not a polling schedule.

Use a separate private **existing-vendor-documents** storage bucket. Vendors can access only their own invited revalidation; buyers and routed approvers follow existing visibility rules; reconciliation is limited to authorized SAP/admin users. Service functions validate identity, invitation state, tenant and permission on every mutation. Regenerate database types after the migration.

## 6. Verification and rollout

- Test permission inheritance and explicit restrictions for built-in/custom roles and tenant scopes.
- Test both approval modes, skip flags, buyer/company routing, clarification/resubmit and cross-tenant denial.
- Test that Process B never creates or updates a new-vendor `vendors` row or new-vendor approval progress.
- Run KYC/OCR retention and API-error regressions, reconciliation decision tests, maker-checker tests and fail-closed SAP/DMS response tests.
- Keep UUID-filtered lookups bounded and all growing queues paginated.
- Verify the complete new-vendor invitation/registration flow as a regression, then both existing-vendor routes with test accounts and authorized document downloads.
- Deploy the connected backend functions and document the exact migration, functions, bucket and frontend files required for self-hosted Quality/Production.
- Live SAP master/update and DMS verification will require an available Quality destination; configuration errors will be shown distinctly and no Production configuration will be changed without approval.

## Main implementation areas

- New existing-vendor invitation, revalidation, approval, reconciliation and SAP/DMS functions under `supabase/functions/`, with shared routing/auth helpers.
- New revalidation and reconciliation pages/components, plus isolated KYC adapters that reuse safe helpers rather than current vendor-writing components.
- Targeted updates to invitations, routes/navigation, User Management permission matrices, approval queues and audit/report filters.
- One additive database migration, generated types, focused tests and self-hosted deployment documentation.
