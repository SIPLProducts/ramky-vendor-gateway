# Clearer Existing Vendor Typography and KYC Information

## Changes

1. Use the sidebar’s font family consistently across Existing Vendor queue, comparison, saved review and DMS content, including table headers, values, buttons and information tooltips. Keep compact spacing and single-line values; do not change the sidebar or other portal screens.
2. Simplify each Saved KYC Details cell to the saved value, its existing Pending/Verified/Not Applicable badge and one information icon beside the badge.
3. Move the source/provenance line (for example, **GST · Form-derived snapshot**) and **Against submitted: Matched** out of the visible table and into that information tooltip only.
4. Replace the long information paragraph with short lines showing the actual saved details:
   - **Source:** GST · Form-derived snapshot
   - **Against submitted:** Matched
   - **Pending:** Saved from the form; independent provider verification is not confirmed.
   Use equally short, accurate explanations for Verified, missing evidence and Not Applicable. Omit the submitted comparison when there is no saved value.
5. Keep hover, keyboard focus and click access to the information icon. Preserve full-value tooltips, bank masking, saved reviewer remarks, green acknowledged rows and existing disabled-button explanations.

## Boundaries

Presentation only. Do not change stored records, KYC status calculations, SAP calls, review permissions, the nineteen required acknowledgements, DMS sending or New Vendor behavior.

## Technical Details

- Update the existing review rendering in `src/pages/ExistingVendorReconciliation.tsx` and scoped styles in `src/index.css`.
- Reuse the font family applied to sidebar navigation rather than introduce a new font or change global design settings.
- Keep the source and comparison values derived from the existing `savedKycDisplay` result; move them into the tooltip without changing that helper’s logic.

## Checks

- Compare computed font families for sidebar navigation and Existing Vendor table/body/header text and information tooltips.
- Confirm provenance and Against submitted appear only inside the information tooltip, not as visible table text.
- Check concise Pending/Verified/Not Applicable explanations through hover, focus and click.
- Check at the user’s 943 × 532 viewport and a standard desktop size, retaining nowrap, full-value access and contained table scrolling.
- Run existing review tests and inspect the latest build result. Use fictional browser records where authorized live data is unavailable; do not modify real vendor reviews.
