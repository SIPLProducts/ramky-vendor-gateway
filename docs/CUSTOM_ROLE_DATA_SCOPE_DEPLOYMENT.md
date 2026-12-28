# Custom role Dashboard data scope

## Basic use

1. Open User Management → Custom Roles → Create Role (or Edit).
2. Choose any role name and select Data Scope:
   - Assigned Companies Only: the user's company assignments define visible vendors. No assignments means no Dashboard records from this scope.
   - All Companies (Read Only): no company assignment is required.
3. Save the role, open Screens, enable Dashboard, and save permissions.
4. Assign the role to the intended user. Sign out and back in after assignment or changes.
5. Dashboard readers can open vendor details, view documents and read approval comments. The existing Dashboard date, status and draft filters still apply. They do not gain edit, approve, reject, upload or delete access. Document downloads remain hidden in Dashboard details; existing Dashboard export is unchanged.

Active role and Dashboard permission must belong to the same role for its Data Scope to count. With several eligible roles, All Companies takes precedence. Inactive roles and disabled Dashboard permissions grant no reader scope. Built-in administrator, Buyer/Finance and existing operational custom roles retain their current access and routing rather than switching to this reader scope. Role names are not used to grant new reader access.

## Quality / Production rollout

The connected Lovable Cloud migrations have been applied. Self-hosted Quality and Production are separate and have not been changed.

Back up the currently served frontend folder and take your usual on-premise database backup. Download the repository containing this change. Apply **only these two new SQL files**, in this order, using your existing database-owner deployment connection:

1. `drizzle/migrations/0012_custom_role_dashboard_data_scope.sql`
2. `drizzle/migrations/0013_dashboard_reader_private_file_access.sql`

Do not run all historical migrations against an already provisioned database. These files add role scope and scoped read-only policies; they do not change PAN/Aadhaar values, invitation handling, document metadata or approval stages. No edge function deployment or functions-container restart is needed.

For the existing Quality folder convention, after uploading the two files to `backend/migrations/`, the following applies each in a single transaction and stops on an error:

```bash
BACKEND=/opt/Ramky_Applications/DEV/VMS/backend
for file in 0012_custom_role_dashboard_data_scope.sql 0013_dashboard_reader_private_file_access.sql; do
  sudo docker compose -f "$BACKEND/docker-compose.yml" exec -T db \
    psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 --single-transaction \
    < "$BACKEND/migrations/$file" || break
done
```

Use the database-owner account already established for your server if it differs. Record each successful filename in your existing deployment tracking before a later migration runner is used. These migrations are intended to run once; do not re-run a successfully applied file.

Build the frontend using the correct Quality environment settings and replace the served `dist/` with the tested new output, retaining the previous folder for rollback. Use the same ownership/permissions and reload procedure as your working deployment. Once Quality checks pass, repeat for Production with Production settings and its own backup.

## Verification checklist

- Any arbitrary role name with All Companies and Dashboard enabled shows the same company-wide record population as an administrator using the same Dashboard date/status filters.
- Assigned Companies Only shows records in the user's assigned companies; an unassigned reader has no records.
- View Details, Documents and Approval Comments open for visible vendors. Check an actual stored document preview, not just its filename.
- Edit, approve, reject, upload and delete are unavailable. Test direct write rejection using an isolated reader account; never attempt destructive checks on a real vendor.
- Removing Dashboard permission or making the role inactive removes the new access after signing back in.
- A Buyer, Finance approver, SCM CO, SAP Team and administrator retain their existing queues/actions.
- Existing Vendor stays paused; PAN/Aadhaar labels and New Vendor invitations are unchanged.

Controlled browser checks cover the dialog, saving scope, both Dashboard filters, details, document list and comments. Source regression guards cover permission requirements and restrictive write policies. Effective authenticated read/write rejection and real private-file preview still need a suitable reader account in Quality: the requester's preview account cannot open User Management, and the agent's SQL read connection cannot execute authenticated-only helpers.

## Rollback

If a newly configured role needs to be paused, disable its Dashboard permission or deactivate that role using an administrator account. That revokes its new reader scope without deleting records. Restore the previous frontend folder if needed; the additive schema may remain. Restoring only the frontend does **not** revoke server-side data access, so disable the affected new reader roles first. Avoid dropping columns or altering existing approval permissions during a rollback.