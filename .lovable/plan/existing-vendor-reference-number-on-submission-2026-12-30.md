# Existing Vendor Reference Number on Submission

## Requested outcome
Keep **Reference Number** and add a separately stored **Existing Vendor Ref Number**. Both contain the same saved submission reference, such as **E00001**. SAP Vendor Code remains a separate identifier; it must not appear as the submission reference.

## Confirmed current behavior
- `existing_vendor_revalidations` currently has `reference_number` but no separate Existing Vendor reference column.
- The Existing Vendor reference generator assigns E-prefixed numbers on first submission and preserves issued references on resubmission.
- The submission response includes the saved revalidation record.
- The Existing Vendor success popup currently uses the SAP vendor code as its reference, and the subsequent confirmation screen suppresses the saved reference.

## Implementation
1. Add a nullable text column `existing_vendor_ref_number` to Existing Vendor revalidation records through a forward migration.
2. On successful first submission, allocate the reference using the existing sequence once, then save that exact value into both reference columns in the same operation. Do not introduce a second counter or generate another reference.
3. Keep both values unchanged on resubmission and later review/DMS updates. Drafts have no submission reference.
4. Populate the new column for already-submitted records from their saved `reference_number`. Preserve historical references exactly; do not renumber older records or restart the E sequence.
5. Show the saved **Existing Vendor Ref Number** in the submission success popup and confirmation screen. Keep **Reference Number** available and label **SAP Vendor Code** separately.
6. In the **Existing Vendor** screen's **Reconciliation Queue**, display two adjacent columns explicitly named **Reference Number** and **Existing Vendor Ref Number**. Show both in the comparison screen's vendor summary too.
7. Display the same two columns in **All Existing Vendor**, and include both in its saved preview and Excel export. Preserve filtering, pagination, access restrictions and review rules; keep compact, single-line reference cells.

## Technical details
- Update the existing reference-assignment trigger so its early-return paths also maintain the new column without accepting a caller-supplied replacement reference.
- Extend the summary view, Existing Vendor list responses and frontend record mappings only where needed to carry the new value.
- Stage the forward migration in the applicable self-hosted update/deployment paths in order; do not alter previously applied migration files.
- Keep New Vendor tables, numbering, registration, approval and DMS behavior unchanged.

## Verification
- Test first submission, sequential E numbering, resubmission retaining both references, drafts remaining unnumbered, and copying an older issued reference unchanged.
- Check popup and confirmation screen using controlled submissions without creating a real vendor; verify both list columns, saved preview and Excel agree with the returned saved value.
- Run the relevant tests and check the latest build results.
- Report separately whether the self-hosted Quality/Production rollout was verified.
