# Existing Vendor Saved Review Preview and Visual Improvements

## Goal
Make Existing Vendor screens easier to use and let All Existing Vendor show the complete saved reconciliation review, not just the vendor-details popup.

## 1. Saved review preview in All Existing Vendor
- Remove the Compare icon from this list; keep View with a clearly visible tooltip.
- View opens a read-only review within All Existing Vendor, with Back to All Existing Vendor returning to the same search, filters and page.
- Reuse the reconciliation presentation so the preview includes:
  - Reference number, vendor name and SAP vendor code.
  - Saved Current SAP and Vendor Submitted Details, with Matched, Different or Missing Data results.
  - All nineteen fields, including Contact, Address & Classification.
  - Saved KYC evidence and verification status.
  - Each field acknowledgement, reviewer name, date and remark.
  - Overall acknowledgement, reviewer and remark.
  - Vendor Data, DMS and Overall Status.
  - Vendor DMS documents, individual sync statuses and authorized preview/download actions.
- Load the saved review only. Opening or refreshing this preview must not call SAP, compare again, invalidate acknowledgements or change records.
- Hide acknowledgement forms, comparison-refresh actions and DMS selection/send controls in this preview. Unacknowledged fields display Pending.
- If no saved comparison exists, explain that it is unavailable rather than inventing results or calling SAP.

## 2. Reliable action tooltips
- Fix tooltip attachment locally for Existing Vendor action icons, avoiding changes to buttons across the portal.
- Show View Details, Compare, Comments, Refresh and document action names above their icons on mouse hover and keyboard focus.
- Keep labels on one line with viewport collision handling and accessible names.

## 3. Light-green acknowledged rows
- Apply a light-green background to rows with a valid saved field acknowledgement in both comparison sections and the read-only preview.
- Once acknowledged, replace that row's Acknowledge button with the saved Acknowledged status, reviewer, date and remark. There is no enabled repeat-acknowledgement button on a valid acknowledged row.
- In the editable reconciliation screen, pending rows retain the Acknowledge button subject to existing access and record-state rules. In the All Existing Vendor read-only preview, pending rows show Pending without an action button.
- Keep Matched, Different, Missing Data and KYC badges separate and readable; acknowledgement is not KYC verification or SAP synchronization.
- Pending or invalidated acknowledgements must not receive the acknowledged-row styling.

## 4. More usable space and gradient buttons
- Reduce the expanded desktop sidebar from its current 256px to approximately 208px on the Existing Vendor queue, reconciliation detail and All Existing Vendor screens only.
- Preserve navigation names, access controls, collapse/expand behavior and mobile navigation.
- Reduce outer spacing where needed while retaining compact readable text and single-line record names with full-value tooltips.
- Apply blue-to-green gradient styling to enabled action buttons on these screens, including icon actions, with readable lettering, visible focus and clear disabled states.
- Keep destructive actions distinct and do not recolor status badges or navigation as buttons.
- Avoid unnecessary horizontal scrolling at ordinary desktop widths; retain scrolling where a narrow viewport cannot show all information legibly.

## Technical details
- The existing detail action already reads saved revalidation data, documents, events and the overall reviewer name, and permits authorized All Existing Vendor readers without granting comparison or acknowledgement authority.
- Reuse that detail action for preview loading and use a separate query key from live comparison.
- Refactor the shared reconciliation view to support an explicit read-only mode; retain live Compare behavior in the queue.
- The shared button currently discards its forwarded reference. Use a local reference-capable tooltip trigger in CompactActionButton rather than modifying the portal-wide button.
- Use the existing fieldAcknowledgement validity helper for green rows.
- Keep sidebar sizing and gradient styles scoped to the affected Existing Vendor screens.
- No database migration, new API integration, server-function change or permission expansion is planned. Preserve current saved data; this is not a new historical-version archive.

## Checks
- Browser-check tooltips on hover and keyboard focus, including actual icon buttons.
- Verify All Existing Vendor has no Compare icon and View shows the selected vendor's saved nineteen-field review, remarks, evidence and DMS documents.
- Assert preview requests use detail only and no comparison, acknowledgement, SAP refresh or sync request occurs.
- Check completed and pending records, missing saved comparison, loading/error/retry states and return to the retained list position.
- Verify valid acknowledged rows are green while pending/invalidated rows are not.
- Check compact layouts at the current preview size and standard desktop/mobile widths; confirm other portal screens retain their sidebar and button appearance.
- Run existing nineteen-field review-rule tests and add a focused test for read-only preview request selection if extracted into shared logic.
- Confirm the final build checks pass.

## Unchanged requirements
New Vendor flows, login design, permissions, stored reference numbers, nineteen-field acknowledgement rules, masking, SAP updates and completion rules remain unchanged. Completed still requires verified Vendor Data and confirmed DMS synchronization. DMS sending remains pending the supplied API contract.
