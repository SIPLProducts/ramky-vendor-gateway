# Existing Vendor screen visibility control

## Goal
Add one **Show Existing Vendor Screens** switch under **Admin Configuration → Screen Config**. It controls Existing Vendor presentation throughout the portal, including Existing Vendor API configuration entries, without pausing server functions or changing workflows.

## Behavior
- Default to **On** to preserve the current restored behavior.
- **On:** show Existing Vendor screens and controls only where the user's existing permissions allow them. This switch does not grant access.
- **Off:** hide Existing Vendor navigation, invitation tabs/actions, on-behalf entry points, approval/reconciliation screens, audit tabs, process badges/filters, and Existing Vendor permission controls.
- Direct Existing Vendor page links show a clear “Existing Vendor screens are hidden by administrator configuration” message rather than mounting the hidden screen or starting its requests.
- Hide Existing Vendor API entries in SAP API Settings, related screen-level test selections and exports; direct links to their editing screen show the same visibility notice. The confirmed configured entry is **Existing Vendor Details**. Keep generic/shared KYC and SAP APIs visible.
- Retain all records, documents, API configuration, saved permissions and invitation validity. Re-enabling restores their presentation.
- Server functions, API execution, private-file authorization, approval routing, New Vendor behavior, PAN/Aadhaar labels and custom-role Dashboard scope remain unchanged.
- This is a visibility setting, not an API shutdown or a new security permission. Calls outside the hidden screens remain governed by existing authorization.

## Implementation order
1. Add an Existing Vendor visibility card with the switch, explanatory text and its own Save Changes button beside the existing Reports Configuration card.
2. Persist one boolean configuration value through the existing `portal_config` settings pattern. Its current policies permit administrator roles to manage settings and permit settings reads; reuse those controls without widening access.
3. Add a shared configuration reader and visibility helpers. Replace frontend hard-coded availability checks throughout navigation, permission editors, invitations, registration wrappers, details/documents and page boundaries. Keep backend availability enabled.
4. While loading the setting, avoid briefly displaying Existing Vendor controls. On a settings error, show a retryable notice rather than silently treating hidden screens as enabled. Keep unrelated screens usable.
5. Preserve hidden permission values when saving other permissions, and move an open Existing Vendor tab to its New Vendor counterpart when the setting is turned off.
6. Apply the same visibility rule to Existing Vendor SAP API rows and associated editing links, test selections and screen exports. Identify entries by explicit Existing Vendor classification/name, not broad matches that could hide shared APIs.
7. Refresh the saved setting in the current session after saving and on ordinary page focus/reload for other sessions. No realtime infrastructure is required.
8. Document Quality/Production rollout and the fact that no function deployment or storage-policy change is required for this visibility feature.

## Verification
- Save Off, reload, and confirm the switch stays Off.
- Check desktop/mobile navigation, invitation tabs, role/user controls, audit tabs and direct Existing Vendor links.
- Confirm Existing Vendor API configuration entries disappear without deleting or deactivating them, while shared API entries remain.
- Save unrelated permissions while hidden; confirm Existing Vendor permissions are preserved.
- Save On and confirm the same authorized screens and API entries return.
- Check that users without Existing Vendor permissions gain no access when On.
- Retain focused tests for default/On/Off behavior, permission preservation and API filtering; exercise the running screens in Chromium.
- Run relevant New Vendor, PAN/Aadhaar and Dashboard scope regressions, and verify the latest typecheck/build result.
- Do not send real invitations, approve real records or make SAP transactions for these checks.

## Technical details
- Existing settings UI: `src/pages/AdminConfiguration.tsx`; reuse the query/mutation conventions in `src/hooks/useScreenConfig.tsx`.
- Proposed key: `screen_config_existing_vendor`, containing `{ "visible": true }`; absent configuration defaults to true. Store only this non-sensitive setting, never copy other portal configuration values into a public response.
- Replace frontend usage of `src/lib/existingVendorAvailability.ts` with a settings-backed hook/shared boundary where needed; keep `supabase/functions/_shared/existing-vendor-availability.ts` unchanged.
- Integrations include `src/App.tsx`, desktop/mobile navigation, screen permission checks/editors, invitations, audit/user-management screens, registration and shared document/detail displays, and SAP API list/edit screens.
- No new table, column, policy or schema migration is proposed. The default can be supplied by the reader until the administrator first saves the setting.
- Quality/Production receive the updated frontend built with their own environment. The saved value belongs to each environment's existing configuration table.
