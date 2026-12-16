# Existing Vendor SAP Lookup Autofill

## Goal

Make **Existing Vendor Invitation** and **Create Existing Vendor On Behalf** work code-first:

1. Enter the SAP Vendor Code and click **Lookup**.
2. Call the configured **Existing Vendor Details** API.
3. Fill the new **Vendor Name** field from `VEND_NAME`.
4. Match `COMP_CODE` to a portal company, automatically select **Company**, and display SAP’s `COMP_NAME`.

New Vendor Onboarding remains unchanged.

## User Experience

- Place **SAP Vendor Code + Lookup** and a read-only **Vendor Name** field beside each other; stack them on small screens.
- Allow Lookup without requiring Company first. If a company is already selected, use it as the preferred match.
- For the supplied example, populate:
  - Vendor Name: `TEST BROK`
  - Company: `Royaume Estates Pvt Ltd`
  - Stored company code: `4001`
- Keep the portal tenant UUID internally for permissions, invitations, cache, and revalidation records.
- If several accessible rows have different company codes, ask the user to select a company and retry rather than choosing arbitrarily.
- If the SAP company is unavailable or outside the user’s assigned companies, show a clear error and do not enable creation.
- Changing the vendor code clears the derived vendor name, company selection, and master confirmation. Changing Company manually also invalidates the lookup.
- Keep invitation creation disabled until Lookup succeeds and an accessible company is resolved.

## SAP Request And Response Handling

For invitation Lookup, send exactly:

```json
{
  "VEND_CODE": "<entered vendor code>",
  "LINK_GET": "X",
  "DETAIL_GET": ""
}
```

Map the summary response explicitly:

| SAP field | Portal destination |
|---|---|
| `VEND_NAME` | Vendor Name and saved vendor name |
| `COMP_CODE` | Match `tenants.code`, then save the matched tenant UUID |
| `COMP_NAME` | Company display and SAP master snapshot |

The summary does not echo `VEND_CODE`; preserve the validated, entered vendor code instead of rejecting the response for a missing code.

Use the active **Existing Vendor Details** configuration rather than the outdated **Existing Vendor Master** name. The active configuration is a proxy POST to `/vendor/taxf4/help?sap-client=300` and currently has no request-field rows, so the required body must not depend on those empty mappings.

Keep detailed reconciliation refresh separate. When that refresh needs SAP detail, use the supplied `DETAIL_GET: "X"` / `LINK_GET: ""` request and preserve the entered vendor code while mapping the supplied lowercase detail fields; never overwrite a detailed snapshot with a summary-only response.

## Access And Data Safety

- Require `vendor_invitations_existing` permission before calling SAP.
- Return only company matches the caller can access, then verify company membership/admin access and screen permission for the resolved company.
- Revalidate the resolved company and vendor summary again during invitation/on-behalf creation; do not trust browser-supplied names or tenant IDs.
- Reuse the existing `(tenant_id, sap_vendor_code)` cache after company resolution. No schema change is required.
- Preserve existing email, approval routing, on-behalf authorization, reconciliation permissions, and New Vendor behavior.

## Technical Changes

- Update `supabase/functions/_shared/existing-vendor.ts`:
  - Add summary/detail request modes with the exact SAP flags.
  - Add `VEND_NAME`, `COMP_CODE`, and `COMP_NAME` normalization.
  - Support the supplied lowercase detail response fields without removing existing mappings.
  - Accept summary/detail responses that do not echo the vendor code.
- Update `manage-existing-vendor-invitations` for code-first lookup, accessible-company resolution, and creation using the resolved company.
- Keep reconciliation refresh on the detail mode in `manage-existing-vendor-reconciliation`.
- Update `ExistingVendorInvitations.tsx` for the Vendor Name field, automatic Company selection, stale-result resets, and validation in both dialog modes.
- Update the existing-vendor deployment guide and self-hosted file/function checklist; no database migration is needed.

## Verification

- Unit-test the exact `LINK_GET` and `DETAIL_GET` request bodies.
- Test the supplied sample: `4027159` → `TEST BROK` → company code `4001` → Royaume Estates Pvt Ltd.
- Test responses without an echoed vendor code, empty arrays, unknown company codes, inaccessible companies, and multiple company rows.
- Verify both existing-vendor dialogs autofill and reset correctly, and that creation remains blocked after a failed or stale lookup.
- Run existing invitation/on-behalf/reconciliation regression tests and browser-check both dialogs.
- Confirm the preview build and deployed functions; identify live Quality SAP verification separately because preview tests will use controlled SAP responses.
