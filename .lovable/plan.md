# Hide Acknowledged On

## Change

Hide the **Acknowledged On** column in Existing Vendor **Field Comparison** and **Contact, Address & Classification**, including the saved read-only preview in All Existing Vendor.

Keep **Acknowledgement**, **Acknowledged By** and **Remark** visible. Rebalance column widths to use the freed space and reduce the tables’ minimum widths where practical.

## Preserve

Keep every saved acknowledgement timestamp unchanged. This is a display-only change: no changes to review rules, stored data, permissions, SAP/DMS actions or the overall acknowledgement card.

## Technical Details

Remove the date header and corresponding cell from the existing shared review rendering in `src/pages/ExistingVendorReconciliation.tsx`. Adjust scoped column widths in `src/index.css`.

## Checks

Confirm the date column is absent in both tables and the saved preview, with all remaining headers aligned to their values. Check at 943px and standard desktop widths, preserve saved reviewer/remark details, run existing review tests and inspect the latest build result.
