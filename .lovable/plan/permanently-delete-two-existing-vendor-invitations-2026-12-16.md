# Permanently Delete Two Existing Vendor Invitations

## Scope

Permanently remove only these two selected, already-cancelled Existing Vendor invitations and their related records:

- **SAP Vendor Code 4027042** — invitation `e1733c38-a50d-4065-864f-1299f627e5ba`; revalidation `1e2010b5-30a9-49d8-b1b3-61b8dc126fe3`.
- **SAP Vendor Code 4026998** — invitation `76638c04-a326-4801-a7bf-9918382aafa1`; revalidation `6f61bc7d-ef77-4639-982e-f9a9193be0a7`.

The database check confirmed:

- Both revalidations are **cancelled**.
- There are no uploaded document records or private storage files for either revalidation.
- There are no approval-progress rows, invitation email events, or linked New Vendor records.
- Each revalidation has two activity-history rows: four history rows in total.

## Deletion Steps

1. Re-check the exact invitation and revalidation IDs immediately before deletion.
2. Delete any document and approval rows belonging to the two revalidation IDs, then delete their four activity-history rows.
3. Delete the two rows from `existing_vendor_revalidations` to release the invitation relationship that caused error **23503**.
4. Delete any email events belonging to the two invitation IDs, then delete the two rows from `vendor_invitations`.
5. Use only these exact UUIDs. Do not alter database relationships, permissions, other invitations, or any New Vendor data.

## Verification

- Confirm both invitation IDs and both revalidation IDs no longer exist.
- Confirm no related documents, approvals, history, email events, or storage files remain.
- Confirm no rows were created, changed, or deleted in the New Vendor `vendors` table.
- Report the final deleted counts. This is a scoped data cleanup only: no migration, application-code change, deployment, or schema change is needed.
