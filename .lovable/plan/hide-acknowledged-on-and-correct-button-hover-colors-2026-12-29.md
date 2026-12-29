# Hide Acknowledged On and Correct Button Hover Colors

## Change

Hide the **Acknowledged On** column in Existing Vendor **Field Comparison** and **Contact, Address & Classification**, including the saved read-only preview in All Existing Vendor.

Keep **Acknowledgement**, **Acknowledged By** and **Remark** visible. Rebalance column widths to use the freed space and reduce the tables’ minimum widths where practical.

## Button Hover Colors

On Existing Vendor screens, enabled outlined/text buttons and action icons should use their normal text/icon color as the solid hover background, with white text and icons. Apply the same readable treatment on keyboard focus.

- View uses blue; Download uses teal; Compare uses indigo; Comments uses teal.
- Clear Selection uses a red action tone, with red background and white text on hover rather than disappearing against white.
- Refresh, Back and pagination retain their neutral action tones with contrasting hover text.
- Acknowledge and Sync retain their existing primary gradients and white text; do not turn their white text color into a white background.
- Keep disabled buttons muted and non-interactive. Do not apply action-button fills to tabs, checkboxes, selection controls or the small information icons.
- Keep named tooltips readable and all hover changes scoped to Existing Vendor screens.

## Preserve

Keep every saved acknowledgement timestamp unchanged. This is a display-only change: no changes to review rules, stored data, permissions, SAP/DMS actions or the overall acknowledgement card.

## Technical Details

Remove the date header and corresponding cell from the existing shared review rendering in `src/pages/ExistingVendorReconciliation.tsx`. Adjust scoped column widths in `src/index.css`.

Use semantic action-color and foreground tokens for enabled hover/focus rules, with enough priority to override conflicting button variants or saved design settings. Mark Clear Selection with its own action tone in the existing review page. Leave the shared portal-wide button styles unchanged.

## Checks

Confirm the date column is absent in both tables and the saved preview, with all remaining headers aligned to their values. Check at 943px and standard desktop widths, preserve saved reviewer/remark details, run existing review tests and inspect the latest build result.

Check Clear Selection before and after selecting documents, hover/focus View and Download icons, primary gradient buttons and disabled Sync. Confirm the hover background matches the normal action text color and text/icons remain white, with selection and document actions unchanged.
