# Existing Vendor Reconciliation View And Document Downloads

## Goal

Add the existing **View Details** action to the Existing Vendor Reconciliation queue and open the same **Vendor Details** dialog used on the other screens. Enable document preview and **Download** controls inside its existing **Documents** tab. Keep **Compare**, comments, reconciliation decisions, SAP/DMS synchronization and every New Vendor workflow unchanged.

## User Experience

- Add the same eye-icon **View Details** action used on the other screens beside **Compare** and the comments icon for every visible reconciliation row.
- Open the existing read-only **Vendor Details** dialog—do not create a different dialog design:
  - **All Details** — buyer and invitation details, reference number, Existing Vendor Code, Existing Vendor Name, organization, address/contact, statutory, bank, classification, financial and other submitted registration information.
  - **Documents** — the existing document list with file name, document type, size and upload date, populated from Existing Vendor documents.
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

- Extend the shared `VendorReviewDialog` with an explicit Existing Vendor data mode. Its default New Vendor path remains unchanged; Existing Vendor mode loads through the protected reconciliation `detail` action and maps the full/legacy revalidation data into the fields already used by this dialog.
- Extend `VendorDocuments` with an explicit Existing Vendor document/bucket adapter rather than duplicating its design. The default continues querying New Vendor documents; Existing Vendor mode receives authorized `existing_vendor_documents` rows and uses `existing-vendor-documents` for preview/download.
- Connect **View Details** in `ExistingVendorReconciliation.tsx` to the shared dialog with downloads enabled for this authorized reconciliation screen. Existing New Vendor callers retain their current download settings.
- Reuse the existing registration-data normalization and document-download helper where possible; add focused mapping helpers and tests for the new adapter.
- No database migration or new permission is required. Existing table, storage and function authorization remains the access boundary.

## Verification

- Test full-form and legacy-data mapping, document labels, correct Existing Vendor bucket/file paths, download failure handling and unchanged comparison behavior.
- In an authenticated preview, click **View Details**, confirm it is the same Vendor Details dialog used elsewhere, inspect all tabs, preview available documents and download a real document; confirm the downloaded file is non-empty and has the expected name/type.
- Confirm **Compare** still opens the same workbench below the table and comments remain unchanged.
- Verify an unauthorized user cannot load the record or documents.
- Run focused New Vendor regression checks and confirm the preview build has no errors.
- Update the Existing Vendor self-hosted deployment notes if the connected function changes; Quality/Production deployment remains a separate rollout step.
