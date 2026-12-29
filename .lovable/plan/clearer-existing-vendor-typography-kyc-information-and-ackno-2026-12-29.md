# Clearer Existing Vendor Typography, KYC Information and Acknowledgement Columns

## Changes

1. Use the sidebar’s font family consistently across Existing Vendor queue, comparison, saved review and DMS content, including table headers, values, buttons and information tooltips. Keep compact spacing and single-line values; do not change the sidebar or other portal screens.
2. Simplify each Saved KYC Details cell to the saved value, its existing Pending/Verified/Not Applicable badge and one information icon beside the badge.
3. Move the source/provenance line (for example, **GST · Form-derived snapshot**) and **Against submitted: Matched** out of the visible table and into that information tooltip only.
4. Replace the long information paragraph with short lines showing the actual saved details:
   - **Source:** GST · Form-derived snapshot
   - **Against submitted:** Matched
   - **Pending:** Saved from the form; independent provider verification is not confirmed.
   Use equally short, accurate explanations for Verified, missing evidence and Not Applicable. Omit the submitted comparison when there is no saved value.
5. Keep hover, keyboard focus and click access to the information icon. Preserve full-value tooltips, bank masking, green acknowledged rows and existing disabled-button explanations.
6. Separate saved field acknowledgement details into table columns in both **Field Comparison** and **Contact, Address & Classification**, also in the saved read-only preview:
   - **Acknowledgement:** Acknowledge button while pending, or Acknowledged status after review.
   - **Acknowledged By:** saved reviewer name, such as Suresh Mareddy.
   - **Acknowledged On:** saved review date and time.
   - **Remark:** saved reviewer remark, such as Acknowledged by Suresh Mareddy.
   Do not stack the name, date or remark inside the Acknowledgement cell. Pending and display-only rows show a dash in the three detail columns. Keep names/date single-line and long remarks shortened with full-value tooltips.
7. Keep column widths compact. Retain contained horizontal table scrolling where these additional columns cannot fit at 943px, rather than clipping values or making text too small.

## Boundaries

Presentation only. Do not change stored records, KYC status calculations, SAP calls, review permissions, the nineteen required acknowledgements, DMS sending or New Vendor behavior.

## Technical Details

- Update the existing review rendering in `src/pages/ExistingVendorReconciliation.tsx` and scoped styles in `src/index.css`.
- Reuse the font family applied to sidebar navigation rather than introduce a new font or change global design settings.
- The current saved field acknowledgement already has separate reviewer-name, timestamp and remark properties. Render those in separate visible table columns; do not change their storage or add a migration.
- Keep the source and comparison values derived from the existing `savedKycDisplay` result; move them into the tooltip without changing that helper’s logic.

## Checks

- Compare computed font families for sidebar navigation and Existing Vendor table/body/header text and information tooltips.
- Confirm provenance and Against submitted appear only inside the information tooltip, not as visible table text.
- Check concise Pending/Verified/Not Applicable explanations through hover, focus and click.
- Check at the user’s 943 × 532 viewport and a standard desktop size, retaining nowrap, full-value access and contained table scrolling.
- Verify acknowledged rows show the correct saved reviewer, timestamp and remark in their own cells, pending rows show dashes, and read-only previews show identical saved details without action buttons.
- Run existing review tests and inspect the latest build result. Use fictional browser records where authorized live data is unavailable; do not modify real vendor reviews.
