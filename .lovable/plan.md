# Existing Vendor field acknowledgement and completion

## Screen behavior

- In **Vendor Data**, add an acknowledgement control to all nineteen comparison rows: the seven **Field Comparison** fields and the twelve **Contact, Address & Classification** fields.
- The additional fields are Email, Phone, Address, City, Postal Code, State / Region Code, Country, Account Holder Name, MSME Category, Material Group, Vendor Category and Location Classification.
- Each field shows **Pending** or **Acknowledged**, with reviewer, time and remark after acknowledgement. Bank values remain masked.
- For **Matched**, **Acknowledge** saves the server-generated remark `Acknowledged by <logged-in reviewer name>`; no manual remark is needed.
- For **Different** or **Missing Data**, **Acknowledge** opens a remark input and requires the reviewer's remark before saving.
- Keep **View Verification** for saved KYC evidence. KYC Verified/Pending remains separate and never automatically acknowledges a field.
- Show progress such as **4 of 19 fields acknowledged**. The overall **Acknowledgement** card stays disabled until all nineteen fields are acknowledged.
- After all nineteen are complete, the reviewer enters the overall remark and clicks **Acknowledge**. This sets **Vendor Data: Verified**. It does not change SAP, KYC results, reconciliation decisions or the existing bank second-review rule.
- Contact, Address & Classification uses the same Matched/Different/Missing Data acknowledgement rules. These fields have no inferred KYC verification; their saved KYC column remains unavailable where no evidence contract exists.

## Completion and All Existing Vendor

- Use three clear statuses on **All Existing Vendor**:
  - **Vendor Data:** Pending until the overall acknowledgement is complete, then Verified.
  - **DMS:** Pending until the required current documents have explicit successful DMS confirmation, then Synced.
  - **Overall Status:** Pending Review before data verification, Pending DMS after data verification, and Completed only when Vendor Data is Verified and DMS is Synced.
- Replace the current Workflow Status, KYC-based Verification and separate Acknowledgement columns with those three columns. Keep search, pagination, View Details and Compare. Saved KYC evidence remains available inside the detail screen.
- DMS sending remains disabled until its API contract is supplied. Selecting documents never changes DMS or completion status.
- A vendor with no required current documents cannot be marked Completed through a manual or empty DMS response.
- Records already Completed remain Completed as historical records. Records still in review and future submissions follow the new field-acknowledgement rules.

## Technical implementation

- Add `field_acknowledgements` JSONB to `existing_vendor_revalidations`, defaulting to `{}`. Each entry stores field, comparison, remark, reviewer ID/name, timestamp and the review version; do not store full bank values in remarks or events.
- Add an atomic authenticated `acknowledge_existing_vendor_field` database function. It must validate the record, caller access, editable state, field name against the nineteen allowed fields, and comparison version; derive Matched/Different/Missing Data on the server; generate the matched reviewer remark from the logged-in profile; and require a manual remark otherwise.
- Strengthen `acknowledge_existing_vendor` so overall acknowledgement requires all nineteen current field acknowledgements, the overall remark and the expected record version.
- When SAP, submitted data or KYC data changes, clear field and overall acknowledgements so the review is repeated. Keep the existing audit events, but leave Event Timeline hidden.
- Update `existing_vendor_review_summary` to expose Vendor Data, DMS and Overall Status using the rules above, including the historical-Completed exception.
- Add an `acknowledge_field` action to `manage-existing-vendor-reconciliation` and return field acknowledgement details with the existing detail response.
- Guard `sync-existing-vendor-dms` so it cannot mark a record Completed before overall data verification. Mark Completed only after explicit success for every required current document, and record per-document success evidence for the DMS status. Future selected-document DMS integration must use the same completion guard.
- Update `ExistingVendorReconciliation.tsx`, `AllExistingVendors.tsx` and `existingVendorReconciliation.ts`; leave New Vendor behavior, SAP/KYC mapping and existing reconciliation decisions unchanged.

## Verification and rollout

- Add focused frontend tests for matched auto-remarks, required discrepancy/missing-data remarks, nineteen-field gating and the three Overall Status values.
- Extend the isolated PostgreSQL tests for reviewer identity, required remarks, incomplete-field refusal, stale versions, unauthorized access, invalidation, historical Completed records and New Vendor isolation.
- Extend function tests for `acknowledge_field` and for DMS refusing completion before data verification or after partial/document failure.
- Run controlled browser checks for all nineteen acknowledgements, overall acknowledgement, All Existing Vendor status changes and disabled DMS sending. Do not claim a real DMS sync without Quality SAP confirmation.
- Deployment will require one new database migration, the updated frontend, and the updated reconciliation/DMS functions. Quality verification comes before Production.
