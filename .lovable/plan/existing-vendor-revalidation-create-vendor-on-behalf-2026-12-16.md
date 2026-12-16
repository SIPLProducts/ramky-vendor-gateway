# Existing Vendor Revalidation — Create Vendor On Behalf

## Goal
Add **Create Vendor** beside **Existing Vendor Invitation** in the Existing Vendor Revalidation tab. The buyer can complete KYC on the vendor’s behalf, just as they can in New Vendor Onboarding. Leave the new-vendor process unchanged.

## User experience
1. Clicking **Create Vendor** opens **Create Existing Vendor On Behalf**. Do not repeat the New/Existing Vendor selector.
2. Select the company, look up the SAP Vendor Code, confirm the SAP vendor details, and enter the contact details. Keep the existing choice of Direct To Reconciliation or Standard Approval.
3. Clicking **Start Revalidation** creates an on-behalf draft and opens the existing four-section KYC form immediately. No invitation email is sent and the buyer stays signed in as themselves.
4. Show an **On Behalf Of [Vendor Name]** banner, with Save Draft, Review And Submit, and return to Invitations.
5. Add an **On Behalf** indicator and a **Continue Revalidation** action for eligible drafts in the Existing Vendor list, so the buyer can resume later.

## Access and workflow
- Require Existing Vendor invitation permission for the selected company, both when starting and when reopening the form.
- Only the creating buyer with current company access may edit an on-behalf draft; possessing its ID or token alone must not grant access.
- Preserve all PAN, GST, MSME and Bank verification requirements, document replacement safeguards, declaration requirements and submitted-record locking.
- Direct To Reconciliation goes to the existing reconciliation queue.
- For Standard Approval, auto-complete the Buyer stage only when the submitting user is the recorded inviting buyer in an on-behalf flow. Continue through the remaining configured stages without bypassing SCM or Finance approvals.
- Record the actual buyer as the actor in draft, document and submission history; do not treat them as the vendor account.

## Technical details
The current New Vendor Create Vendor action creates an invitation without email and opens its registration form. The Existing Vendor invitation action currently sends email, and its form uses recipient-email checks and invitation claiming. Add a distinct authenticated on-behalf path rather than weakening those recipient checks.

- Extend `AdminInvitations` and `ExistingVendorInvitations` to expose the new action and reuse the SAP lookup/contact form with separate invitation and on-behalf modes.
- Extend `manage-existing-vendor-invitations` with authenticated on-behalf creation. Set the existing invitation `created_on_behalf` flag, keep `onboarding_type = existing_vendor`, and create the record in `existing_vendor_revalidations` without sending email.
- Open `/revalidate-vendor?onBehalfOf=<invitation-id>` under the buyer’s existing session. Skip vendor-account claiming in this mode.
- Extend the revalidation request helper and server authorization to resolve this ID, verify creator and current company permission, and preserve normal token-recipient checks for emailed invitations.
- Preserve `vendor_user_id` for the vendor’s identity rather than writing the buyer into it. Save the buyer in actor/update fields.
- Before altering storage access, inspect the live document policies and permission helper. Add narrowly scoped authorization for the recorded on-behalf creator while the record is editable, using an additive migration if required. Keep the bucket private.
- Reuse separate existing-vendor documents, progress and event tables. Do not write new-vendor records or approval progress.
- Update existing-vendor approval seeding to implement the Buyer-stage rule above, including cases where all later stages are skipped.
- Update self-hosted rollout documentation with the changed functions, frontend and any required migration.

## Verification
- Test on-behalf creation sends no email and retains the buyer’s session.
- Test another buyer, an unauthorized company and an expired/locked record cannot be edited; ordinary recipient invitations retain their current access rules.
- Test private document uploads and draft resumption for the authorized buyer without assigning them as the vendor.
- Test KYC/declaration gating, Direct To Reconciliation, and Standard Approval with only the submitting Buyer stage auto-completed.
- Check both invitation tabs in the preview, including starting and continuing an on-behalf draft. Run relevant regressions and verify new-vendor Create Vendor remains unchanged.
- Live SAP/KYC checks require the configured services; identify any checks that use test responses rather than claiming live verification.