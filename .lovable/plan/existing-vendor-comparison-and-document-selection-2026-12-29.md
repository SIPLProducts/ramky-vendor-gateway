# Existing Vendor comparison and document selection

## Goal
Make the Existing Vendor comparison screen easier to review, with separate **Vendor Data** and **Vendor DMS** tabs. Keep New Vendor registration, PAN/Aadhaar labels, approval permissions and bank-review safeguards unchanged.

## Confirmed current behavior
- The comparison screen already loads live SAP details and shows invitation SAP, current SAP, vendor-submitted and saved KYC values.
- It currently mixes comparison, review actions, documents and timeline on one screen.
- Match and KYC verification currently share one result calculation, so equal SAP/vendor values can still show Not Verified. Review resolution is a separate concept.
- The existing DMS action sends all current documents; it does not support document selection. The requested selected-document API contract has not been provided.

## 1. Vendor Data tab
- Keep the vendor header, reference, SAP vendor code and live-SAP timestamp above both tabs.
- Present the main table as **Field | Current SAP | Vendor Submitted Details | Result | Action**.
- Place saved KYC evidence and SAP-at-invitation values in expandable row details so the main comparison remains readable.
- Highlight changed values and show separate indicators:
  - **Matched:** both SAP and vendor values are present and equal after normalization.
  - **Different:** both values are present but different.
  - **Missing Data:** one or both values are absent; absence is not a successful match.
  - **SAP Changed Since Invitation:** a separate indicator when the invitation baseline differs from current SAP.
  - **KYC Verified / Not Verified:** separate from the SAP/vendor comparison.
  - **Resolved / Resolution Required / Pending Second Review:** separate review status.
- Apply comparison-only match/difference indicators to contact, address and classification fields too, without adding approval gates or unsupported KYC claims.
- Keep summary counts consistent with the labeled comparison scope. Missing values must not inflate the Matched count.

## 2. Verify action — confirmed choice
- **Verify** opens the saved KYC evidence for that field, displaying the submitted value, saved verified value, verification state and whether the two values match.
- Show unavailable evidence clearly; do not infer success or make a fresh KYC call.
- Verify is read-only: it does not save a decision, resolve a difference or change the application status.
- Keep **Accept Vendor**, **Retain SAP** and **Request Clarification** distinct from Verify.
- Preserve required review comments, existing reconciliation eligibility and independent second review for bank changes.
- Put comments close to the decision controls and explain disabled actions clearly.

## 3. Vendor DMS tab
- Show current Process B documents with document type, filename, upload date, preview/download and individual selection checkboxes.
- Provide **Select All**, clear selection and the selected-document count. Keep previous document versions viewable but not selectable for replacement sync.
- Selection alone never calls an API or marks anything synced.
- Show **Sync Selected Documents** disabled with **DMS API integration pending** until the supplied API contract is implemented.
- Do not use the existing send-all DMS action as a substitute for selected-document sync on this screen.
- Keep existing DMS server functions unchanged in this phase; do not remove stored documents or change prior sync statuses.
- Retain pagination and selection across document pages, clearing selections that are no longer eligible after data refresh.

## 4. Checks
- Add focused tests for equal/different/missing values, separate KYC state and changed SAP baseline.
- Check Verify displays saved evidence and makes no verification or decision request.
- Check existing Accept/Retain/Clarify behavior and bank second-review requirements remain intact.
- Check both tabs, authorized document preview/download, individual/select-all selection, pagination and refresh selection cleanup.
- Check no DMS request occurs from selection or the disabled sync button.
- Check the administrator's Existing Vendor visibility switch still blocks hidden screens.

## Technical scope
- Update the Existing Vendor comparison page and shared frontend comparison helpers; reuse existing tabs, document preview and private-download patterns.
- Keep presentation comparisons separate from reconciliation readiness logic so this visual change does not introduce new workflow gates.
- Use only Process B records/documents and current access checks.
- No database migration or server-function deployment is planned for this phase. Quality/Production rollout needs the updated frontend built with that environment's configuration.

## Deferred: selected-document DMS integration
Wait for the owner to provide the endpoint, authentication method, request/response samples and document transport format. Private credentials must be supplied through Secrets, not chat.

Then implement a separately reviewed server change that validates selected document IDs against the authorized record and current versions, sends only selected files, records per-document outcomes and handles partial failure. Define completion rules before marking an application completed; syncing a subset must not imply all required documents were created.