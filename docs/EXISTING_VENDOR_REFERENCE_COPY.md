# Existing Vendor reference copy rollout

## Behavior
`reference_number` remains the issued reference. `existing_vendor_ref_number` is its separately stored copy, not a new sequence or SAP identifier. First submission allocates once; resubmission, acknowledgements and DMS retain both. Previously submitted records copy their existing reference without renumbering. The migration preserves their existing `updated_at` values and acknowledgement identity.

The Existing Vendor queue, comparison/saved preview, All Existing Vendor and Excel show both fields. Submission popup and confirmation show the saved reference and label SAP Vendor Code separately. New Vendor numbering and behavior remain unchanged.

## Existing self-hosted Process B installations
1. Back up the current frontend and function sources; confirm migrations through 0018 are already installed.
2. Apply `drizzle/migrations/0019_existing_vendor_reference_copy.sql` verbatim, once, transactionally. Both `scripts/selfhost/deploy-latest.sh` and `scripts/lib/30-migrations.sh` stage it as `20261230130000_existing_vendor_reference_copy.sql`. Their execution path uses a single transaction for this file so its timestamp-trigger restoration cannot be left half-applied.
3. Deploy `manage-existing-vendor-reconciliation` and replace the frontend using the target environment's existing configuration. No secret changes are needed.
4. Verify both reference fields in a permitted queue/list, submission confirmation, saved preview and Excel. Compare both stored values before/after resubmission; never make a real SAP transaction just to check references.

The alternate installer still requires the preceding Process B migrations to have already been installed; this change does not unify the historical migration installers or certify a fresh installation. Keep using one installer/tracking system per environment to avoid reapplying the same migration under another tracking table.

## Checks performed
Lovable Cloud migration and queue-function deployment succeeded. Live saved references are identical, including E00001 and historical date references. Sixty-six focused Bun tests and isolated PostgreSQL tests passed, including concurrent allocation and New Vendor daily numbering. Controlled browser checks passed for queue, comparison, All Existing Vendor, saved preview, Excel contents, and actual submission/confirmation components with fictional props. The requesting account's real queue was empty; real end-to-end submission and self-hosted Quality/Production rollout were not performed.

## Rollback
Restore the previous frontend and function sources if necessary; leave the additive column and trigger copy rule in place. Never drop references, restart the sequence, renumber issued records or restore an old database over later submissions.
