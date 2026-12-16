# Existing Vendor Reconciliation View And Document Downloads

## Goal

Add the existing **View Details** action to the Existing Vendor Reconciliation queue and open the same **Vendor Details** dialog used on the other screens. Enable document preview and **Download** controls inside its existing **Documents** tab. Keep **Compare**, comments, reconciliation decisions, SAP/DMS synchronization and every New Vendor workflow unchanged.

## User Experience

- Add an eye-icon **View** button beside **Compare** and the comments icon for every visible reconciliation row.
- Open a read-only **Existing Vendor Details** dialog using the same visual structure as the current Vendor Details dialog:
  - **All Details** — buyer and invitation details, reference number, Existing Vendor Code, Existing Vendor Name, organization, address/contact, statutory, bank, classification, financial and other submitted registration information.
  - **Documents** — uploaded Existing Vendor documents with file name, document type, size, upload date and current/previous status.
  - **GST Compliance Report** — display information already saved with the Existing Vendor submission; do not trigger live KYC lookups or write New Vendor validation records.
- Support both the full shared registration-form data and older revalidation records, showing `-` where information is unavailable.
- Preserve Existing Vendor reconciliation protections, including masked bank values and read-only presentation.

## Documents And Downloads

- Add an eye-icon preview action and a clearly labelled/icon **Download** button for every document.
- Preview image and PDF files with the existing preview components; provide a safe fallback for unsupported file types.
- Download from the private `existing-vendor-documents` bucket using the existing short-lived signed-link helper and original file name.
- Show per-action loading and failure feedback, prevent repeated clicks while busy, and clean up preview object URLs when the dialog closes.
- Do not query `vendors`, `vendor_documents`, `vendor-documents` or other New Vendor storage.

## Technical Changes

- Add an Existing Vendor review dialog and document-list component under `src/components/existing-vendor/`.
- Connect the new View action in `ExistingVendorReconciliation.tsx` to the existing protected reconciliation `detail` action, which already enforces company-scoped `existing_vendor_reconciliation` access and returns the revalidation, documents and events.
- Reuse the existing registration-data normalization and document-download helper where possible; add focused mapping helpers for the read-only view.
- No database migration or new permission is required. Existing table, storage and function authorization remains the access boundary.

## Verification

- Test full-form and legacy-data mapping, document labels, correct Existing Vendor bucket/file paths, download failure handling and unchanged comparison behavior.
- In an authenticated preview, open **View**, inspect all tabs, preview available documents and download a real document; confirm the downloaded file is non-empty and has the expected name/type.
- Confirm **Compare** still opens the same workbench below the table and comments remain unchanged.
- Verify an unauthorized user cannot load the record or documents.
- Run focused New Vendor regression checks and confirm the preview build has no errors.
- Update the Existing Vendor self-hosted deployment notes if the connected function changes; Quality/Production deployment remains a separate rollout step.
