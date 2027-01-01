# Clear Tab Labels and Application-Wide Sliding Highlight

## Goal
Make tab names easy to read and apply the approved blue-to-teal sliding selected highlight across approval and other application tabs. Keep every existing label, count, icon and action unchanged.

## Changes
1. Improve Vendor Data / Vendor DMS label clarity in the All Existing Vendor saved preview first: use the sidebar font family, medium-weight text around 13px, white selected text and dark-blue unselected text. Keep sufficient space around labels without making the screens oversized.
2. Keep the moving highlight behind the text and icons. Avoid text fading during movement; ensure the selected label is legible throughout the transition and in keyboard focus.
3. Apply the same appearance to Existing Vendor Approvals, including stage tabs, Pending Approvals and Waiting for Previous Approval; the shared approval screens; Purchase Approval and Finance Review detail tabs; and editable Existing Vendor reconciliation tabs.
4. Roll the shared treatment out to other existing tab rows: invitations, vendor review, SAP/DMS Sync, document verification/KYC, configuration, permissions, users and reports. Retain status badges and their meaning rather than recoloring them as ordinary labels.
5. Support long names, varying tab widths, conditional tabs, nested tabs and narrow screens. Keep names on one line and allow the tab row to scroll where needed instead of squeezing or clipping text. Accommodate existing wrapped layouts without drawing the highlight across unrelated rows.

## Technical Details
- The shared tab implementation is in `src/components/ui/tabs.tsx`; the current preview-only two-tab highlight is in `src/index.css` and enabled from `src/pages/ExistingVendorReconciliation.tsx`.
- Implement a reusable selected-tab indicator that follows the actual selected tab dimensions, rather than relying on the preview's fixed two-column calculation. Recalculate when selection, visible tabs, container size or scroll position changes.
- Consolidate conflicting page-specific active backgrounds and typography so shared styling remains consistent. Preserve existing controlled selection, URL state, keyboard navigation, disabled states and visibility checks.
- Respect reduced-motion preferences and show a visible keyboard-focus outline. Keep the indicator non-interactive and behind label content.
- Presentation only: no changes to saved data, approval eligibility, acknowledgements, DMS sending, registration, permissions or numbering.

## Checks
- Inspect the saved review at the user's current 1084 × 597 size and at 1280 × 1800; verify both Vendor Data and Vendor DMS labels and switching.
- Exercise approval stage and queue tabs, long waiting labels and counts, invitation tabs, SAP/DMS tabs and a multi-tab configuration screen using safe sample responses where necessary.
- Verify keyboard selection, reload persistence where already supported, conditional tabs, horizontal scrolling, resize and reduced motion. Confirm text and icons remain visible above the indicator.
- Read the latest build check and run existing focused review/approval regression tests. Do not send real approvals or SAP/DMS requests during visual testing.

## Result
Selected tabs are clearly filled blue-to-teal with readable white labels; other tabs have readable dark labels. The same treatment is used throughout the application without changing what any tab does.