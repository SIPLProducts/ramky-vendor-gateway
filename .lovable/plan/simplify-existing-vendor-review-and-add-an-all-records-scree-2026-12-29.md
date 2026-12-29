# Simplify Existing Vendor review and add an all-records screen

## Outcome
Keep Existing Vendor review simple, give future submitted records references such as E00001 and E00002, and add an All Existing Vendor screen. New Vendor numbering, records and workflows stay unchanged.

## 1. Existing Vendor reference numbers
- Use an independent, portal-wide sequence for Existing Vendor submissions: E00001, E00002, E00003 and onwards. It does not reset each day; numbers above 99999 must not be truncated.
- Assign a reference only on the first successful submission, including on-behalf submissions. Drafts do not consume references, and resubmission keeps the saved reference.
- Preserve already-issued references and their historical links. Do not renumber existing tickets on this approval.
- Ensure concurrent submissions cannot receive duplicate references. Sequence gaps after unsuccessful transactions are acceptable; references are identifiers, not a record count.

## 2. All Existing Vendor
- Add a separate All Existing Vendor navigation item and page, controlled by screen permission and the saved Show Existing Vendor Screens setting.
- List caller-visible Existing Vendor records across workflow states, not just the reconciliation queue. All means all records the signed-in person is authorized to see, not unrestricted access.
- Show Reference, SAP Vendor Code, Vendor Name, Company, Submitted Date, Verification Status (Verified/Pending), Acknowledgement (Acknowledged/Pending), DMS Status (Synced/Pending), and View Details/Compare where permitted.
- Verification Status comes from saved successful KYC evidence matching applicable submitted values. Missing or unsuccessful required evidence means Pending; unregistered GST/MSME and other inapplicable checks must not block verification.
- Keep workflow status separate so Pending KYC cannot be confused with approval or acknowledgement.
- Include search by reference/vendor name/SAP code, status filters and pagination: 10 by default, with 10/20/30/50 choices.
- Opening the list or View Details does not call SAP. Compare retains the existing live detail lookup for authorized reviewers.

## 3. Simpler Vendor Data
- Remove the Event Timeline card from this screen only; preserve audit history and existing comments access.
- Keep the table clear: Field | Current SAP | Vendor Submitted Details | Comparison | Verification.
- Comparison shows Matched, Different or Missing Data. Verification shows Verified or Pending based on saved KYC; matching SAP alone does not mean KYC verification.
- Remove the visible Accept Vendor/Retain SAP controls and complex Review Actions presentation from this simplified review.
- Keep saved KYC evidence accessible through View Verification, without calling a new verification API.
- Replace Review Actions with Acknowledgement: a short review confirmation, a required Remark field and an Acknowledge button.
- Acknowledge records who reviewed, when and their remark, then displays Acknowledged. It does not change vendor values, select SAP update values, mark KYC as passed, reconcile the record, or trigger SAP/DMS.
- Existing reconciliation decisions, SAP update authorization, bank independent-review checks and stored workflow statuses remain intact. Automatic acceptance, retention and SAP updates are outside this approval; any later replacement of that workflow requires explicit go-ahead.
- Invalidate the acknowledgement when the submitted data or compared SAP values change so an older acknowledgement cannot represent a newer comparison.

## 4. Vendor DMS
- Show a clear overall Synced/Pending status and retain document selection, preview and download.
- Display per-document Synced only when evidence identifies the confirmed file/version. A record-level timestamp alone must not mark newly uploaded/replaced documents as synced.
- If historical success cannot be tied to a specific file, keep that file Pending while separately showing any recorded overall sync.
- Keep Sync Selected Documents disabled with a short API details pending explanation. Selecting documents never sends them or marks them synced.
- Do not add the new DMS API integration until its contract is supplied.

## Technical details
- The current database function assigns Existing Vendor references using the shared daily New Vendor counter. Replace only the Existing Vendor allocator with a dedicated protected sequence, preserving existing non-null reference numbers and uniqueness.
- Add only acknowledgement persistence required for actor, timestamp, remark and reviewed comparison identity. Authorize writes server-side using existing company/process access; reject empty remarks and closed/non-reviewable records.
- Derive verification consistently through shared rules for the all-records page and detail screen. Confirm saved KYC shapes and applicability across supported vendor types before implementing the derivation.
- Inspect current DMS success evidence before implementing file-status mapping. Do not invent per-file success from aggregate counts.
- Extend Existing Vendor permission/configuration boundaries to the new screen without broadening record visibility or exposing private documents.
- Keep changes confined to Process B. Quality/Production rollout will require the new migration, updated frontend and affected Existing Vendor function; provide exact files and backup/rollback instructions after implementation.

## Verification
- Test E numbering, first submission, resubmission, concurrent uniqueness, large sequence values and unchanged New Vendor references.
- Test Verified/Pending with matching saved KYC, missing evidence, failures and inapplicable checks; acknowledgement never changes KYC or SAP readiness.
- Test acknowledgement permissions, required remark, persistence, duplicate-click handling and invalidation after data changes.
- Test DMS statuses against confirmed versions and replaced/unconfirmed files; selecting documents makes no SAP call.
- Check the running screen for removed timeline, simple acknowledgement, both tabs, list search/filter/pagination and hidden-screen configuration.
- Verify unauthorized users cannot read/write via the new page or handler, and preserve bank-review safeguards and PAN/Aadhaar labels.

## Deferred
- Renumbering existing tickets is not included; existing references remain valid.
- SAP value-changing actions are not replaced by acknowledgement.
- Selected-document DMS sending waits for the API contract.
