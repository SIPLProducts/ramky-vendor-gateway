# Compact Existing Vendor Screens

## Scope
Refresh only the Reconciliation Queue, its vendor comparison screen (Vendor Data and Vendor DMS), and All Existing Vendor. Keep login, shared navigation, other portal screens, existing labels, permissions, API calls and review rules unchanged.

## Layout changes
1. Reduce oversized headings, text, card padding and vertical gaps using a scoped compact style. Target page headings around 20px, card headings 16px, readable body text 13–14px and secondary text 12px. Keep keyboard focus and usable button sizes.
2. Remove the extra inner page padding on these screens where the shared layout already supplies it. Use approximately 12–16px card spacing and 8–12px section gaps rather than stacked large gaps.
3. Put **Reconciliation Queue**, record count, **Search Vendors** and a refresh icon in one compact toolbar on desktop. The search already exists: retain its matching behavior and search fields, add a search icon, and retain its accessible label. Allow the toolbar to wrap neatly on smaller screens.
4. Replace queue and list row buttons with consistent icons for **View Details**, **Compare** and **Comments**, with named tooltips on hover and keyboard focus and accessible names including the vendor. Use a named refresh icon for the queue and All Existing Vendor. Keep acknowledgement and sync buttons visibly named because they perform important review actions.
5. Tighten table cell padding and column widths. Allow long vendor/company names to wrap within sensible widths; show long secondary text compactly with full text available in a tooltip. Keep every field available, including reference, GSTIN, SAP code, BP number and status. Avoid an oversized Actions column.
6. Make the All Existing Vendor search, status filters and refresh control a compact wrapping toolbar. Preserve filtering, status badges and existing pagination.
7. Compact the comparison summary, Vendor Data/DMS tabs, field tables, acknowledgement card and document controls. Keep all nineteen fields, evidence, reviewer remarks and document statuses available; do not hide them to force a screen fit.

## Scrolling expectations
Aim to show the toolbar and short queues without unnecessary vertical scrolling at 100% browser zoom. Reduce horizontal scrolling on normal desktop widths. At narrow widths, retain local table scrolling when necessary rather than shrinking text beyond readability or removing columns. Long comparison forms and larger record sets may still need scrolling; retain pagination and do not clip content.

## Technical details
- Update `src/pages/ExistingVendorReconciliation.tsx`, `src/pages/AllExistingVendors.tsx` and scoped styles in `src/index.css`.
- Respect existing theme-driven font and padding variables by overriding only the compact screen scope; do not alter global defaults or shared table/card primitives.
- Reuse the existing tooltip and icon controls, semantic color tokens, dialogs and pagination boundaries.
- No database migrations, function deployment, data edits, authentication changes or changes to the nineteen-field acknowledgement/DMS completion rules.

## Verification
- Check desktop at 100% zoom, including the supplied small preview dimensions (941×532), a typical laptop viewport and a larger desktop viewport; also check mobile wrapping.
- Confirm short queue rows are visible sooner, toolbar spacing is reduced, and content is not clipped or hidden behind the header.
- Exercise search, no-match/reset, refresh, pagination, View Details, Compare and Comments. Confirm icon tooltips appear on keyboard focus and each action has a clear accessible name.
- Check comparison and DMS readability, full remarks access and unchanged acknowledgement/DMS gates using existing focused tests.
- Review the running screen and latest build result before marking the change complete.
