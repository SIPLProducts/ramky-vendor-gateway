# Existing Vendor Readability Refinement

## Goal
Improve unclear text in Reconciliation Queue, Field Comparison and the other Existing Vendor review sections without making the screens oversized. Preserve the Existing Vendor Reconciliation heading and vendor summary layout that the owner finds clear.

## Changes
0. Prioritize font weight, not larger text: normal body/help text at 400, table labels and controls at 500, and section titles at 500–600. Avoid heavy bold explanatory paragraphs and blanket weight inheritance. Keep the currently clear page heading and vendor summary unchanged.
1. Keep the sidebar font consistently across page headings, card titles, explanatory text, tabs, badges, tables and review tooltips. Ensure headings and supporting paragraphs do not fall back to a different typeface.
2. Keep rich blue-to-teal gradient card title bars, with clear medium-weight titles around 14px. Move long explanatory paragraphs off the gradient onto the white card body, using normal-weight, dark readable text around 12px and comfortable line spacing. Retain the full existing wording rather than removing important review instructions.
3. Apply this treatment consistently to Field Comparison, Contact, Address & Classification, Acknowledgement and Vendor DMS. Keep status badges on contrasting surfaces; ensure Pending/Synced labels in gradient headings remain readable.
4. Improve Reconciliation Queue title/count readability while retaining its compact search and refresh controls. Use clearly differentiated title, count, input and icon colors rather than inherited header colors on every element.
5. Review All Existing Vendor and its saved preview for the same heading, help-text and badge issues. Maintain compact single-line table values, complete-value tooltips, separate acknowledgement columns, action colors and light-green acknowledged rows.

## Scope and Safeguards
- Presentation only, limited to Existing Vendor queue, comparison, DMS, All Existing Vendor and saved review.
- No changes to labels, data, approval routes, permissions, acknowledgement eligibility, completion filtering or DMS behavior.
- Keep Acknowledged On hidden and preserve all saved review information.
- Do not globally enlarge fonts or alter the login, sidebar or other portal screens.

## Verification
- Check the running app at 1084×597 (the owner's current size), 943px width and 1280×1800.
- Verify computed font weights (400 help/body text, 500 table labels/controls, 500–600 section titles) and that the font matches the sidebar for titles and explanatory paragraphs, no clipped title/count/badge text, and no page-wide horizontal overflow.
- Check foreground/background contrast of normal text at a minimum 4.5:1, including gradient endpoints; test badges and controls independently.
- Inspect queue, both Vendor Data sections, Acknowledgement, Vendor DMS, All Existing Vendor and saved preview using controlled fictional records where real access is unavailable.
- Verify hover/focus tooltips and disabled controls retain their existing appearance and behavior.
- Run the focused Existing Vendor review tests and confirm a clean build after the final changes.

## Technical Details
The current shared card-title rule forces --card-header-weight (default 600), and shared table headings use font-semibold. Override these only inside the Existing Vendor scope, with explicit body/help-text weight so global configuration cannot make paragraphs heavy. Update scoped Existing Vendor typography and contrast tokens in src/index.css and relocate supporting paragraphs within src/pages/ExistingVendorReconciliation.tsx as needed. Adjust src/pages/AllExistingVendors.tsx only for matching readability issues. Do not modify shared portal-wide typography or backend functions.
