# All Existing Vendor Selected-Tab Preview

## Goal
Make the selected Vendor Data or Vendor DMS tab immediately clear using the chosen sliding pill highlight. Apply this only to the saved review opened through View in All Existing Vendor, for approval before any application-wide rollout.

## Design
- Place both existing labels in a compact rounded track with equal-sized tabs.
- Use a blue-to-teal gradient pill behind the selected tab, with white text and a subtle shadow.
- Keep the inactive tab on a pale background with readable dark text.
- Slide the highlight smoothly between tabs without moving the labels or changing the surrounding layout.
- Retain the sidebar font family, restrained font weight, and visible keyboard focus.
- Respect reduced-motion preferences by switching the highlight without animation.

## Scope and safeguards
The saved preview currently uses the shared review workbench in read-only mode, and the selected tab is stored in the URL. Preserve those behaviors and the Vendor Data and Vendor DMS labels.

Do not change the editable Reconciliation screen, other application tabs, saved comparisons, acknowledgements, document selection, DMS synchronization, permissions, or data. No new SAP requests or data changes are required.

## Technical details
1. Add a preview-only styling hook to the tab list in `src/pages/ExistingVendorReconciliation.tsx`, enabled only for its read-only saved preview.
2. Add scoped styles and gradient tokens in `src/index.css`. Use a positioned, non-interactive highlight that moves according to the existing active tab; retain the existing tab controls and their keyboard behavior.
3. Leave the shared `src/components/ui/tabs.tsx` defaults unchanged so other screens retain their current appearance.

## Verification
- Check both selected states in the All Existing Vendor saved preview, with readable white text on the gradient and clear inactive text.
- Check switching by mouse and keyboard, URL persistence after reload, narrow-screen fit, and reduced motion.
- Confirm the editable Reconciliation tabs and other application tabs remain unchanged.
- Confirm viewing and switching do not trigger comparison, acknowledgement, or DMS-send actions.
- Review the new build-check entry and address any reported errors.

## Review point
Stop after the All Existing Vendor preview is ready for visual review. Application-wide rollout waits for the user's approval of this design.
