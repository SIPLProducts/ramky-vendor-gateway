# Shared Vendor Registration Form For Existing Vendors

## Goal

Make both **Existing Vendor Invitation** and **Create Vendor** open the same full **Vendor Registration Form** used by New Vendor Onboarding. Existing vendors will complete the same domestic/international steps, admin-defined steps, review, declaration, draft and submission experience.

The form will additionally show two auto-populated, read-only fields:

- **Existing Vendor Code**
- **Existing Vendor Name**

New Vendor registration remains unchanged.

## User Experience

- Keep the existing invitation dialogs, SAP Lookup, approval-route selection, invitation links and on-behalf creation flow unchanged.
- Keep `/revalidate-vendor?token=...` for invited vendors and `/revalidate-vendor?onBehalfOf=...` for buyers; both will render the shared Vendor Registration Form instead of the separate four-card KYC layout.
- Display Existing Vendor Code and Existing Vendor Name inside the shared form, near its top, using read-only inputs consistent with the existing form styling.
- Populate the values from the server-loaded revalidation/SAP invitation record, not from editable browser input.
- Preserve Save Draft, autosave, resume after refresh, Review & Submit, submission comments and declarations from the shared form.
- Do not show the two existing-vendor fields in New Vendor Onboarding.

## Data Storage

Add an additive database migration for `public.existing_vendor_revalidations`:

- `existing_vendor_code text`
- `existing_vendor_name text`

Migration and persistence behavior:

- Backfill existing rows from `sap_vendor_code` and `vendor_name`.
- Populate both new columns from the validated SAP lookup when an invitation or on-behalf draft is created.
- Keep the current `sap_vendor_code` and `vendor_name` columns synchronized for compatibility with existing lists, approvals, reconciliation and SAP/DMS functions.
- On every draft save and submission, derive both values from the authorized server-side revalidation record so browser tampering cannot change vendor identity.
- Store the complete shared `VendorFormData`, including custom-step values, in `existing_vendor_revalidations.vendor_submitted_data`; keep verification results in `kyc_api_results`.
- Continue storing documents in `existing_vendor_documents` and the private `existing-vendor-documents` bucket. Existing-vendor use must not create or update `vendors`, `vendor_documents`, `vendor_validations` or other New Vendor records.
- Expand the existing-vendor document-type allowlist to support every document used by the shared form, including declaration and additional financial/international documents, while retaining the current PAN/GST/MSME/Bank records.
- Add hydration support for older revalidation drafts that contain the current four-section JSON format.

## Workflow Preservation

- Direct To Reconciliation and Standard Approval continue to use the current status transitions, approval matrix, audit events and on-behalf Buyer-stage behavior.
- SAP reconciliation and DMS synchronization remain in their current screens and tables.
- Extend reconciliation value resolution to read the shared form’s nested Organization, Statutory and Bank fields while retaining support for the older JSON structure.
- Preserve clarification requests: only the reopened fields/sections become editable in the shared form, and the server continues rejecting changes outside that scope.
- Apply the shared form’s mandatory-field, KYC, declaration and document rules on the server as well as in the browser, including the GST/MSME declaration branches.

## Technical Changes

- Turn `ExistingVendorRevalidation.tsx` into the existing-vendor session/record loader that renders `VendorRegistration` in an explicit **existing** mode; remove the separate four-card form presentation from this route.
- Add an existing-vendor persistence adapter behind the shared registration hook/interface for loading, autosave, manual draft save, document persistence and submission. The default New Vendor adapter remains on its current code path.
- Supply the existing-vendor context to `DocumentVerificationStep` so its verification results and files use revalidation storage and it does not perform direct New Vendor table writes.
- Update `manage-existing-vendor-revalidation` for full-form get/save/submit payloads, authoritative identity fields, document metadata and server-side submission checks.
- Update `manage-existing-vendor-invitations` to initialize both new columns for invitation and on-behalf records.
- Update reconciliation field mapping and frontend revalidation types for the new columns and full-form data.
- Regenerate database types through the migration workflow; no New Vendor schema changes are required.

## Verification

- Test automatic population and read-only display of both fields for invitation and on-behalf entry points.
- Test full-form save, refresh/resume and submit; read the saved record back and confirm both new database columns contain the correct values.
- Test that existing-vendor saves and submissions write only Existing Vendor tables/storage.
- Test legacy draft hydration, all shared document types, clarification restrictions, Direct To Reconciliation and Standard Approval routing.
- Run focused New Vendor regression tests to confirm its design, validation, storage and submission behavior are unchanged.
- Browser-check both existing-vendor paths and the New Vendor path, then confirm the preview build and deployed functions.
- Use controlled SAP/KYC responses for automated preview checks; live Quality SAP, KYC, email and DMS verification remains a deployment check on the connected server.
