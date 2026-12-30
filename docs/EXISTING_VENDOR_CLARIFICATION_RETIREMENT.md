# Existing Vendor clarification retirement

Clarification Pending is no longer an active Existing Vendor workflow. Direct Reconciliation proceeds to review; Standard Approval still completes its configured stages before reconciliation.

## Rollout

Apply `drizzle/migrations/0020_retire_existing_vendor_clarification.sql` after migration 0019. Both `scripts/selfhost/deploy-latest.sh` and `scripts/lib/30-migrations.sh` stage it as `20261230140000_retire_existing_vendor_clarification.sql`. Apply atomically before updating the frontend and the `manage-existing-vendor-reconciliation` and `manage-existing-vendor-revalidation` functions.

The migration returns all clarification records to Reconciliation Pending, records a retirement event, preserves historical remarks and submitted data, and rejects future inserts/updates to the retired status. Deprecated clarification columns remain for history. Document editing remains limited to authorized invitation drafts.

## Verification

Run the focused review, reconciliation and DMS Bun tests together, then the submission on-behalf tests separately (their module mocks must stay isolated). Run `test-review-db.sh` with an isolated PostgreSQL installation for migration, reference preservation and authenticated nineteen-field/overall acknowledgement checks.

The controlled browser check passed field acknowledgement, required remarks, overall acknowledgement, reload and DMS eligibility with selected documents. The current preview account lacks real reconciliation permissions, so it did not save real vendor acknowledgements or call SAP. No Quality/Production server rollout was performed.
