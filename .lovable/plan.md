# Existing Vendor Approval Tabs and Year-Based References

## Scope
Add the missing approval queue tabs, change Existing Vendor submission references to a year-prefixed continuous number, and rename the Existing Vendor on-behalf button. Leave New Vendor behavior unchanged.

## 1. Existing Vendor approval queues
The current screen offers approval-stage tabs, but the list service returns only records at the selected current stage.

- Keep the permitted stage tabs (Buyer, SCM CO, SCM Head, Finance and CEO Office).
- Add **Pending Approvals** and **Waiting for Previous Approval** tabs within the selected stage, with accurate counts and separate empty messages.
- Pending Approvals shows Standard Approval records assigned to the signed-in approver whose previous required stages are complete.
- Waiting for Previous Approval shows records assigned to that approver at a later stage while an earlier required stage remains pending. Display the current blocking stage clearly.
- Do not allow Approve or Reject from the waiting tab. Enforce the same restriction on the server, not only in the screen.
- Once earlier stages finish, the record appears under Pending Approvals on the next reload/refetch.
- Preserve mandatory comments, skipped-stage rules, company access, assigned approvers and final routing into reconciliation. Direct To Reconciliation records do not enter these approval queues.
- Keep tab state and pagination consistent when changing stages; do not silently truncate the queues at the first capped batch.

## 2. Continuous year-prefixed submission references
Use **E + submission year + a continuous sequence padded to at least five digits**. Use the India-local submission year consistently.

| Current reference | Replacement |
|---|---|
| E00001, submitted in 2026 | E202600001 |
| E00002, submitted in 2026 | E202600002 |
| E00003, submitted in 2026 | E202600003 |

- Keep older numeric references, including **20261216001** and **20261216003**, unchanged as confirmed.
- Issue a reference only on first successful submission, not when creating or saving a draft.
- Never reset the sequence at a year change. If the last sequence is 3, the next submission in 2027 is **E202700004**.
- Keep issued references unchanged on resubmission and later review or DMS activities; changing the calendar year does not rename an already-issued reference.
- Convert only existing short E-prefixed references, preserving their suffix and using their original submission year.
- Store the same issued value in Reference Number and Existing Vendor Ref Number, preserving the existing separate SAP-reference display rule: on the reconciliation screen, Reference Number remains blank before Compare and shows saved SAP idnum after Compare.
- All Existing Vendor, saved previews, confirmations and Excel continue reading saved submission references and therefore display the updated issued values without inventing another number.
- Preserve documents, acknowledgements, saved comparisons, DMS confirmations, record status and audit history during conversion. Do not invalidate completed reviews merely because a reference changed.

## 3. Invitation button wording
- In **Vendor Invitations → Existing Vendor Revalidation**, rename **Create Vendor** to **Revalidate Vendor**.
- Keep its existing on-behalf form-opening behavior, permissions and no-email behavior.
- Leave the New Vendor Create Vendor button and invitation-sending controls unchanged.

## Technical details
- Update `src/pages/ExistingVendorApprovals.tsx` and `supabase/functions/list-existing-vendor-approvals/index.ts` together for pending/waiting classification and complete authorized results.
- Verify the action handler's earlier-stage guard in `process-existing-vendor-approval` and strengthen only where required for the waiting rule.
- Apply a forward migration updating `assign_existing_vendor_reference_number`; reuse the existing portal-wide sequence rather than adding a yearly counter or new reference column.
- Before migration, inspect reference uniqueness, submission dates, the current sequence, triggers and grants. Ensure the sequence cannot fall behind existing issued E references or be reset by conversion/repeated rollout.
- Handle the existing frozen-reference trigger explicitly during the controlled conversion, restore its immutability afterwards, and retain review timestamps and evidence identity.
- Include the migration in both `scripts/selfhost/deploy-latest.sh` and `scripts/lib/30-migrations.sh` in order. Do not rewrite previously applied migrations.
- Deploy the changed Lovable Cloud functions. Provide the corresponding self-hosted rollout changes without claiming Quality/Production was updated unless verified there.

## Verification
- Test pending versus waiting for assigned users, earlier-stage blocking, skipped stages, movement after prior approval, unauthorized access and attempted approval of a waiting record.
- Test both queues beyond the first API batch and with a lower response cap.
- Test first submission, draft without a reference, duplicate/concurrent submissions, resubmission stability, 2026-to-2027 continuity and suffix overflow beyond five digits.
- Test E-reference conversion, unchanged older numeric references, unchanged SAP idnum and preserved review/DMS evidence.
- Check the two approval tabs, counts, empty states, disabled waiting actions, the Revalidate Vendor button, confirmation, reconciliation, All Existing Vendor preview and Excel in the running app.
- Verify the resulting Cloud data, run focused tests and check the latest build results before reporting completion.
