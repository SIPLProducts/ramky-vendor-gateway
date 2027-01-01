# Clear Tab Text and Hover Visibility

## Goal
Make button-like tab labels clearly readable in Existing Vendor Approvals and the other screens using the same tab style, without changing their actions or data.

## Confirmed findings
- The screenshot shows thin, serif-style labels in Buyer Approval, Pending Approvals and Waiting for Previous Approval.
- The shared tab styling inherits the configurable page font through `--font-sans`; it does not guarantee a sans-serif font.
- Selected tabs currently use white text on a blue-to-teal gradient. Unselected tabs receive only a pale tint on hover.

## Changes
1. Use a consistent, crisp sans-serif font for shared tab labels, including nested label text and counts. Keep labels around 13px with medium weight; avoid thin or heavy lettering.
2. Keep the blue-to-teal selected pill, with solid, clearly readable white text in normal, hover and keyboard-focus states.
3. Give enabled unselected tabs a strong blue fill and white text when hovered, with a visible keyboard-focus outline. Keep inactive labels dark blue when not hovered.
4. Ensure the sliding highlight stays behind the text and never dims, covers or duplicates labels. Keep long labels fully readable through horizontal scrolling on narrow screens.
5. Apply this visibility correction through the shared tabs used by approvals, invitations, SAP Sync, configuration and Existing Vendor review. Leave ordinary action buttons, page/sidebar typography and saved design settings unchanged.

## Technical scope
- Adjust the shared tab rules in `src/index.css` and, only if needed, label/layer handling in `src/components/ui/tabs.tsx`.
- Use semantic color tokens for text, fills and focus states.
- Preserve labels, counts, icons, URL selection, keyboard navigation, reduced-motion support, permissions and approval behavior.
- No database, service or reference-number changes.

## Checks
- Check Existing Vendor Approvals at the reported 1084×597 viewport and at 1280×1800.
- Inspect selected and unselected labels before and during hover, plus keyboard focus and tab switching.
- Verify readable contrast across both ends of the selected gradient and the hover fill.
- Check Existing Vendor review, invitations, SAP Sync and configuration, including narrow-screen scrolling and reduced motion.
- Read the latest build check and run the relevant existing regression tests before reporting completion.
