# Existing Vendor Visibility Refinements

## Scope
Refine the compact Existing Vendor screens using the attached table as a density reference, not by copying its branding or unrelated controls. Preserve the portal colors, all review rules, API behavior, permissions and saved records. Login and unrelated screens stay unchanged.

## Changes
1. Rename only the navigation item **Existing Vendor Reconciliation** to **Existing Vendor** in both desktop sidebar and mobile navigation. Keep its destination, permission key and the page's reconciliation heading unchanged.
2. Remove **Location** and **BP Number** from the Reconciliation Queue table only. Keep these values in saved records, API responses and detail views; retain existing search behavior.
3. Keep buyer company, invited-by name, vendor name, references, GSTIN, SAP code and status on single lines in queue rows. Use bounded widths with ellipsis for long names and full-value tooltips on hover or keyboard focus. Keep buyer email on a separate single line instead of breaking it across characters. Apply the same single-line name treatment to All Existing Vendor; do not truncate comparison evidence or remarks.
4. Keep row-action icons with clearly visible, single-line tooltips **View Details**, **Compare** and **Comments** above the icon, with collision handling at screen edges. Keep **Refresh Queue** and other icon actions clearly named. Preserve accessible names and keyboard focus behavior.
5. Reduce compact-screen page headings to approximately 18px, card headings to 14px, and desktop table/body/control text to 12px. Keep adequate contrast, readable secondary text, useful icon hit areas and mobile inputs large enough to avoid browser auto-zoom.
6. Tighten queue headers/cells and recalibrate column widths after removing the two columns. Lower the current 950px queue minimum width to suit the remaining eight columns; keep local horizontal scrolling on small screens when necessary. Use the compact search/count/refresh toolbar without additional stacked empty space.

## Technical details
Update `src/pages/ExistingVendorReconciliation.tsx`, `src/pages/AllExistingVendors.tsx`, `src/components/existing-vendor/CompactActionButton.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/MobileHeader.tsx` and scoped styling in `src/index.css`. Reuse the existing tooltip controls for full names and action labels. Do not modify shared global table/card defaults, functions, schema or data.

## Verification
- Inspect the running screen at 100% zoom at 941×532, typical laptop and larger desktop sizes, plus mobile.
- Confirm the queue has eight aligned columns with no Location/BP Number cells, single-line names and accessible full-name tooltips.
- Confirm action tooltips show on hover and keyboard focus without clipping and actions still open the correct details, comparison and comments.
- Confirm desktop/mobile navigation displays Existing Vendor while the destination and access checks remain unchanged.
- Exercise search, refresh and pagination; check All Existing Vendor single-line names with controlled responses if the current account still lacks access.
- Run existing review-rule tests and check the latest build result. No real SAP transaction or review update is needed for this presentation change.
