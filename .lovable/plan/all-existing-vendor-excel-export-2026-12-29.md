# All Existing Vendor Excel Export

## Outcome

Add an **Export Excel** button to **All Existing Vendor**. Download a branded workbook containing vendor data and saved **Current SAP** and **Vendor Submitted** values side by side.

## Workbook contents

Use one main **Existing Vendor Data** sheet with **one row per vendor**, rather than one row per comparison field.

Start with reference, SAP vendor code, vendor name, company, Approval Route, submitted date, Vendor Data status, DMS status and overall status. Then place related values in adjacent paired columns:

| Vendor Name | GSTIN — Current SAP | GSTIN — Vendor Submitted | PAN — Current SAP | PAN — Vendor Submitted | … |
|---|---|---|---|---|---|
| Saved vendor name | Saved SAP GSTIN | Submitted GSTIN | Saved SAP PAN | Submitted PAN | Other paired fields |

Repeat this pattern for Legal Name, Trade Name, MSME Number, bank details, contact, address and classification fields. Include the nineteen review fields, separate PAN Holder Name and MSME Entity Name, and any additional saved vendor-submitted fields using readable labels. When no corresponding SAP field exists, leave SAP blank rather than inventing a value. Keep related columns grouped and use cell colors to identify saved match/difference results without adding a result column after every pair.

Use the saved current SAP comparison, not a new SAP lookup. Where no current comparison was saved, clearly show **Not Compared**; do not silently substitute the original SAP snapshot. MSME No leaves the entity name blank. Preserve the review screen's bank masking and show identifiers as text to retain leading zeros.

Do not add detailed KYC provider responses, acknowledgement histories or document downloads to this export; the requested focus is vendor data and SAP versus submitted data.

## Export scope and behavior

- Include every accessible record matching the current search and status filters across all pages, not just the visible page. With filters cleared, export all accessible Existing Vendors, including completed records.
- Keep existing access restrictions. Export is read-only and never calls Compare, Acknowledge or DMS Sync.
- Display export progress, prevent duplicate clicks and provide a clear empty-results message.
- If any list/detail request fails, show an error and do not download an incomplete workbook.
- Preserve the screen's search, filters and current page after download.

## Appearance

- Use the existing locally bundled Ramky logo above the sheet, with the report title, generation date and record count.
- Use rich blue-to-green gradient headers with high-contrast white text.
- Distinguish Current SAP columns with pale blue, Vendor Submitted with pale teal and identity columns with neutral backgrounds.
- Use green for Matched, Verified, Synced and Completed; amber for pending or missing data; pale red for Different. Add a short legend so color is not the only explanation.
- Use a clear Arial font, restrained weights, sensible column widths, readable long addresses, filters and frozen table headers plus vendor identity columns so names remain visible while scrolling across paired values.

## Technical details

The page currently reads a paginated summary and its saved preview loads authorized details using the reconciliation function's `detail` action. Reuse these read-only paths with complete pagination and bounded detail-request concurrency.

Existing Excel utilities use SheetJS. Add a separate lazy-loaded ExcelJS exporter for this workbook because embedded logos and true gradient fills are required; leave existing report exports unchanged. Share field mapping, masking and comparison helpers with the saved review instead of duplicating business rules.

Keep workbook generation in the browser. No new table, migration, permission change, SAP integration or server-function change is planned.

## Verification

- Add tests for full pagination, filters, access/read failures, saved SAP/submitted mapping, missing comparisons, MSME applicability, bank masking and text identifiers.
- Exercise Export Excel in Chromium with controlled records, including more than one page and a completed vendor.
- Inspect the downloaded workbook for the embedded logo, gradient headers, paired column colors, filters, frozen headers/identity columns and correct values; verify one row per vendor and readable layout.
- Confirm that export makes no write or fresh SAP requests, and check the latest build result.