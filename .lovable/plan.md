# Existing Vendor Reconciliation Table Parity

## What changes

Update only the **Existing Vendor Reconciliation** queue shown in the screenshot.

### Table columns

Present the queue in this order:

1. **Buyer Company**
2. **Invited By** — the buyer/creator’s full name, with email fallback
3. **Vendor**
4. **Reference Number**
5. **GSTIN**
6. **Location** — registered city and state
7. **SAP Vendor Code**
8. **BP Number**
9. **Status**
10. **Actions**

Keep the existing pagination and add reference number, buyer company, invited-by name, GSTIN and location to search.

### Actions and comments

- Rename the current **Review** button to **Compare**.
- Clicking **Compare** opens the same field-comparison workbench below the table shown in the second screenshot, with all current comparison and reconciliation actions unchanged.
- Add a **Comments** icon beside Compare, matching the New Vendor list interaction.
- Open an Existing Vendor comments dialog showing the latest comment and history with stage, user, action, comment and date/time.
- Read comments only from `existing_vendor_approval_progress` and `existing_vendor_revalidation_events`; include submission, approval, rejection, clarification and reconciliation comments while removing duplicate entries.
- Do not expose event `details`, bank snapshots or internal payloads in the comments response.

## Reference numbers

- Add `reference_number` and `submit_ref_locked_at` to `existing_vendor_revalidations`.
- Generate the reference on the **first successful submission**, using the same daily `YYYYMMDD + sequence` format and shared counter as New Vendor applications.
- Keep the reference unchanged through clarification, resubmission, reconciliation and SAP/DMS completion.
- Drafts remain without a reference.
- Backfill already-submitted Existing Vendor records using their original submission date; invitations and drafts that were never submitted remain blank.
- Add a uniqueness constraint/index for Existing Vendor reference numbers.

## Data and access

- Extend the reconciliation function’s list response with only safe display fields: company name, invited-by profile, reference, GSTIN and registered location.
- Resolve related tenants, invitations and profiles in batched lookups after the existing per-company permission checks.
- Add a protected `comments` action to the same reconciliation function, using the same `existing_vendor_reconciliation` company access check as Compare.
- Keep all Process B records in the existing-vendor tables. Do not read from or write to `vendors`, `vendor_approval_progress` or other New Vendor records.

## Verification

- Test first submission creates one reference, resubmission preserves it, and unsubmitted drafts remain blank.
- Test company, buyer, GSTIN and location mapping, including missing-value fallbacks.
- Test comments include Existing Vendor history, omit sensitive event payloads and reject users without company access.
- Browser-check Compare opening the existing workbench below, comments, empty comments, search and pagination.
- Confirm the New Vendor list and New Vendor registration workflow remain unchanged.
- Document the additive migration and function/frontend deployment steps for the self-hosted Quality environment.
