# Temporarily Pause Existing Vendor Functionality

## Goal
Temporarily disable the entire Existing Vendor extension, including invitation links and actions, while leaving New Vendor onboarding unchanged. Preserve all Existing Vendor data and code so the extension can be restored later.

## Implementation Order

### 1. Add a reversible pause control
- Use an explicit feature switch rather than deleting code or commenting out large blocks of shared functionality.
- Default the Existing Vendor extension to paused in both the application and its server functions.
- Keep authorization checks intact; re-enabling the extension must restore its existing access rules.

### 2. Hide Existing Vendor screens and controls
- Remove Existing Vendor Approvals and Existing Vendor Reconciliation from desktop and mobile navigation while paused.
- Hide the Existing Vendor Revalidation invitation tab, its invitation/create-on-behalf buttons, and its table. Keep the New Vendor invitation and Create Vendor flows available under their existing permissions.
- Normalize `/admin/invitations?process=existing` to the New Vendor view when permitted; otherwise show the existing access-denied behavior.
- Hide Existing Vendor access tabs, filters, badges, and permission controls in User Management and both role-permission editors. Preserve saved Existing Vendor permissions when users edit unrelated permissions.
- Hide the Existing Vendor Audit Logs tab and adjust shared explanatory text to describe only the available New Vendor process.
- Prevent paused Existing Vendor content from mounting or fetching data through shared registration, review, and document adapters.

### 3. Block direct links and server actions
- Show a clear “Existing Vendor functionality is temporarily unavailable” message for `/revalidate-vendor`, `/approvals/existing-vendor`, and `/sap/existing-vendor-reconciliation`, including invitation-token and on-behalf links.
- Block all nine Existing Vendor server functions while paused: invitation management, invitation email, invitation claiming, registration management, approval listing, approval actions, reconciliation management, SAP sync, and DMS sync.
- Return a consistent safe pause response before business processing. Maintain CORS preflight behavior and existing authentication requirements.
- Prevent lookup, email sending, draft saving, submission, approvals, comparison decisions, comments/detail retrieval, and document actions through the paused application.
- Inspect direct document-storage write permissions during implementation. If those permit writes independently of server functions, add a reversible Existing-Vendor-only write restriction, retaining existing read security and stored files.

### 4. Preserve existing functionality and records
- Do not delete invitations, registrations, documents, approvals, history, SAP settings, permissions, or storage files.
- Do not change existing invitation expiry dates or statuses. Normal expiry still applies when functionality is restored.
- Do not change the shared approval matrix, New Vendor registration, New Vendor approvals, or New Vendor SAP/DMS sync.
- Preserve SAP duplicate-vendor detection used by New Vendor SAP Sync; references to an already existing SAP vendor there are not part of the revalidation extension.

### 5. Validate and prepare deployment
- Add focused tests proving paused links/actions cannot run and do not perform business writes or external calls.
- Test that permission saves preserve hidden Existing Vendor settings.
- Verify desktop/mobile navigation, invitations, User Management, role permissions, and audit logs no longer expose the paused extension.
- Check direct invitation/on-behalf links and authenticated server calls display or return the pause message.
- Run New Vendor regression checks for invitations, Create Vendor, registration, approval screens, and shared View Details/document behavior.
- Confirm clean project checks and document Quality/Production deployment: replace the complete frontend output and deploy the guarded Existing Vendor functions. Document any storage restriction if required.

## Technical Details
- Centralize frontend availability checks and use a shared server-side pause guard across the nine Existing Vendor handlers.
- Keep the default paused setting explicit and documented, with matching frontend/server settings.
- Keep tables and stored records unchanged. Only add a reversible storage-access restriction if the implementation audit establishes it is necessary to prevent independent writes.
- Restoring the feature requires re-enabling both layers and removing any temporary storage restriction; no record recreation or permission reseeding should be needed.

## Acceptance Criteria
- Existing Vendor features are hidden everywhere in the portal and inaccessible through direct process links/actions.
- Existing Vendor records and configured permissions remain intact.
- New Vendor functionality and SAP duplicate checks remain unchanged.
- The pause can be reversed without reconstructing the extension.
