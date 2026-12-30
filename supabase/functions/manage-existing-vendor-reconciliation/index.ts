import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, requireScreen, hasScreen, lookupSapVendorMaster, addExistingVendorEvent, existingCallerClient } from "../_shared/existing-vendor.ts";
import { RECONCILIATION_FIELDS, unresolvedReconciliationFields, sapComparisonChanged, withSapComparisonReference } from "../_shared/existing-vendor-reconciliation.ts";
import { readInBatches } from "../_shared/batched-query.ts";
import { existingQueueDisplay, mergeExistingComments } from "../_shared/existing-vendor-queue.ts";

const queueStatuses = ["reconciliation_pending", "under_review", "clarification_pending", "reconciled", "synced_to_sap", "completed"];
const secondReviewFields = new Set(["account_number", "ifsc_code"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const body = await req.json();
    const action = String(body.action || "list");
    const admin = adminClient();
    if (action === "acknowledge_field") {
      const id = String(body.id || ""); const field = String(body.field || ""); const remark = String(body.remark || "").trim();
      const expected = String(body.expectedUpdatedAt || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !/^[a-z_]+$/.test(field) || !expected || Number.isNaN(Date.parse(expected))) return json({ error: "A valid vendor, field and comparison version are required." }, 400);
      const caller = existingCallerClient(req);
      const { data, error } = await caller.rpc("acknowledge_existing_vendor_field", { _id: id, _field: field, _remark: remark, _expected_updated_at: expected });
      if (error) throw new Error(error.message);
      return json(data);
    }

    if (action === "acknowledge") {
      const id = String(body.id || ""); const remark = String(body.remark || "").trim();
      const expected = String(body.expectedUpdatedAt || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !remark || remark.length > 4000 || !expected || Number.isNaN(Date.parse(expected))) return json({ error: "A valid vendor, remark and comparison version are required." }, 400);
      const caller = existingCallerClient(req);
      const { data, error } = await caller.rpc("acknowledge_existing_vendor", { _id: id, _remark: remark, _expected_updated_at: expected });
      if (error) throw new Error(error.message);
      return json(data);
    }

    if (action === "list") {
      const { data: items, error } = await admin.from("existing_vendor_revalidations")
        .select("id,invitation_id,tenant_id,buyer_user_id,created_by,sap_vendor_code,bp_number,vendor_name,existing_vendor_code,existing_vendor_name,company_code,reference_number,existing_vendor_ref_number,approval_mode,status,current_stage,submitted_at,reconciled_at,synced_to_sap_at,dms_synced_at,acknowledged_at,field_acknowledgements,updated_at,vendor_submitted_data,current_sap_snapshot,sap_master_snapshot")
        .in("status", queueStatuses).order("updated_at", { ascending: false }).range(0, 999);
      if (error) throw new Error(error.message);
      const visible = [];
      for (const item of items ?? []) {
        if (await hasScreen(admin, auth.userId, "existing_vendor_reconciliation", item.tenant_id)) visible.push(item);
      }
      const tenantIds = visible.map((item) => item.tenant_id).filter(Boolean);
      const invitationIds = visible.map((item) => item.invitation_id).filter(Boolean);
      const [tenants, invitations] = await Promise.all([
        readInBatches<any>(tenantIds, (batch, from, to) => admin.from("tenants").select("id,name").in("id", batch).range(from, to)),
        readInBatches<any>(invitationIds, (batch, from, to) => admin.from("vendor_invitations").select("id,created_by").in("id", batch).range(from, to)),
      ]);
      const tenantMap = new Map(tenants.map((tenant) => [tenant.id, tenant]));
      const invitationMap = new Map(invitations.map((invitation) => [invitation.id, invitation]));
      const buyerIds = visible.map((item: any) => invitationMap.get(item.invitation_id)?.created_by || item.buyer_user_id || item.created_by).filter(Boolean);
      const profiles = await readInBatches<any>(buyerIds, (batch, from, to) => admin.from("profiles").select("id,full_name,email").in("id", batch).range(from, to));
      const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
      const queueItems = visible.map((item: any) => {
        const invitedBy = invitationMap.get(item.invitation_id)?.created_by || item.buyer_user_id || item.created_by;
        const display = existingQueueDisplay(item, tenantMap.get(item.tenant_id)?.name, profileMap.get(invitedBy));
        return {
          id: item.id,
          tenant_id: item.tenant_id,
          sap_vendor_code: item.sap_vendor_code,
          bp_number: item.bp_number,
          vendor_name: item.existing_vendor_name || item.vendor_name,
          existing_vendor_code: item.existing_vendor_code,
          existing_vendor_name: item.existing_vendor_name,
          company_code: item.company_code,
          reference_number: item.reference_number,
          sap_reference_number: item.current_sap_snapshot?.sap_reference_number ?? null,
          existing_vendor_ref_number: item.existing_vendor_ref_number,
          approval_mode: item.approval_mode,
          status: item.status,
          current_stage: item.current_stage,
          submitted_at: item.submitted_at,
          reconciled_at: item.reconciled_at,
          synced_to_sap_at: item.synced_to_sap_at,
          dms_synced_at: item.dms_synced_at,
          acknowledged_at: item.acknowledged_at,
          field_acknowledgements: item.field_acknowledgements,
          updated_at: item.updated_at,
          ...display,
        };
      });
      return json({ items: queueItems });
    }

    const id = String(body.id || "");
    if (!id) return json({ error: "Revalidation ID is required." }, 400);
    const { data: revalidation, error } = await admin.from("existing_vendor_revalidations").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!revalidation) return json({ error: "Revalidation not found." }, 404);
    const caller = existingCallerClient(req);
    const visible = await caller.rpc("can_view_existing_vendor_revalidation", { _user_id: auth.userId, _revalidation_id: id });
    if (visible.error || visible.data !== true) throw new Error("You do not have access to this vendor.");
    if (action === "detail" && await hasScreen(caller, auth.userId, "existing_vendors", revalidation.tenant_id)) {
      // Read-only list access does not authorize comparison refresh or decisions.
    } else {
      await requireScreen(caller, auth.userId, "existing_vendor_reconciliation", revalidation.tenant_id);
    }

    if (action === "comments") {
      const [{ data: approvals, error: approvalsError }, { data: events, error: eventsError }] = await Promise.all([
        admin.from("existing_vendor_approval_progress").select("id,level_number,stage,status,comments,acted_by,acted_at,created_at").eq("revalidation_id", id).order("acted_at", { ascending: false }),
        admin.from("existing_vendor_revalidation_events").select("id,action,stage,comments,acted_by,created_at").eq("revalidation_id", id).order("created_at", { ascending: false }).limit(500),
      ]);
      if (approvalsError) throw new Error(approvalsError.message);
      if (eventsError) throw new Error(eventsError.message);
      const actorIds = [...(approvals ?? []), ...(events ?? [])].map((row: any) => row.acted_by).filter(Boolean);
      const profiles = await readInBatches<any>(actorIds, (batch, from, to) => admin.from("profiles").select("id,full_name,email").in("id", batch).range(from, to));
      return json({ items: mergeExistingComments(approvals ?? [], events ?? [], profiles) });
    }

    if (action === "detail" || action === "compare") {
      let comparisonRecord = revalidation;
      let sapWarning: string | undefined;
      let decisionsReset = false;
      if (action === "compare") {
        const result = await lookupSapVendorMaster(admin, revalidation.tenant_id, revalidation.sap_vendor_code, true, "detail");
        if (result.cached) throw new Error("Live SAP details are unavailable. Configure Existing Vendor Details and retry; cached data is not a fresh comparison.");
        result.record = withSapComparisonReference(result.record);
        const editable = ["reconciliation_pending", "under_review"].includes(revalidation.status);
        decisionsReset = editable && sapComparisonChanged(revalidation.current_sap_snapshot, result.record);
        if (editable) {
          const { data: updated, error: updateError } = await admin.from("existing_vendor_revalidations").update({
            current_sap_snapshot: result.record,
            ...(decisionsReset ? { reconciliation_decisions: {} } : {}),
            updated_by: auth.userId,
          }).eq("id", id).select("*").single();
          if (updateError) throw new Error(updateError.message);
          comparisonRecord = updated;
          await addExistingVendorEvent(admin, id, "sap_snapshot_refreshed", auth.userId, { details: { source: "compare", decisions_reset: decisionsReset } });
        } else {
          // Closed/clarification records can be compared without changing historical decisions.
          comparisonRecord = { ...revalidation, current_sap_snapshot: result.record, ...(sapComparisonChanged(revalidation.current_sap_snapshot, result.record) ? { acknowledged_at: null, acknowledged_by: null, acknowledgement_remark: null, acknowledged_snapshot: null } : {}) };
        }
        sapWarning = decisionsReset ? "SAP comparison values changed. Previous decisions were cleared and must be reviewed again." : undefined;
      }
      const [{ data: documents, error: documentsError }, { data: events, error: eventsError }] = await Promise.all([
        admin.from("existing_vendor_documents").select("*").eq("revalidation_id", id).order("uploaded_at", { ascending: false }),
        admin.from("existing_vendor_revalidation_events").select("*").eq("revalidation_id", id).order("created_at", { ascending: false }).limit(500),
      ]);
      if (documentsError) throw new Error(documentsError.message);
      if (eventsError) throw new Error(eventsError.message);
      let acknowledgedByName: string | undefined;
      if (comparisonRecord.acknowledged_by) {
        const { data: reviewer, error: reviewerError } = await admin.from("profiles").select("full_name").eq("id", comparisonRecord.acknowledged_by).maybeSingle();
        if (reviewerError) throw new Error("Acknowledgement reviewer could not be loaded.");
        acknowledgedByName = reviewer?.full_name || undefined;
      }
      return json({ acknowledgedByName, revalidation: comparisonRecord, documents: documents ?? [], events: events ?? [], sapWarning, sapFetchedAt: action === "compare" ? new Date().toISOString() : undefined });
    }

    if (action === "refresh_sap") {
      const result = await lookupSapVendorMaster(admin, revalidation.tenant_id, revalidation.sap_vendor_code, true, "detail");
      if (result.cached) throw new Error("Live SAP details are unavailable. Configure Existing Vendor Details and retry; cached data is not a fresh comparison.");
      result.record = withSapComparisonReference(result.record);
      const { data: updated, error: updateError } = await admin.from("existing_vendor_revalidations").update({ current_sap_snapshot: result.record, reconciliation_decisions: {}, updated_by: auth.userId }).eq("id", id).select("*").single();
      if (updateError) throw new Error(updateError.message);
      await addExistingVendorEvent(admin, id, "sap_snapshot_refreshed", auth.userId);
      return json({ success: true, revalidation: updated });
    }

    if (action === "decision") {
      if (!["reconciliation_pending", "under_review"].includes(revalidation.status)) return json({ error: "This record is not open for reconciliation decisions." }, 409);
      const field = String(body.field || "");
      const decision = String(body.decision || "");
      const comment = String(body.comment || "").trim();
      if (!(RECONCILIATION_FIELDS as readonly string[]).includes(field) || !["accept_vendor", "retain_sap"].includes(decision) || !comment) {
        return json({ error: "A valid field, reconciliation action and comment are required." }, 400);
      }
      const decisions = { ...(revalidation.reconciliation_decisions || {}) };
      const previous = decisions[field];
      let status = "confirmed";
      if (secondReviewFields.has(field) && decision === "accept_vendor") {
        if (!previous || previous.decision !== decision || previous.status !== "pending_second_review") status = "pending_second_review";
        else if (previous.decided_by === auth.userId) return json({ error: "A different authorized reviewer must confirm this bank change." }, 409);
      }
      decisions[field] = { decision, comment, status, decided_by: auth.userId, decided_at: new Date().toISOString(), first_review: previous?.status === "pending_second_review" ? previous : previous?.first_review || null };
      await admin.from("existing_vendor_revalidations").update({ reconciliation_decisions: decisions, status: "under_review", updated_by: auth.userId }).eq("id", id);
      await addExistingVendorEvent(admin, id, status === "confirmed" ? "reconciliation_decision" : "bank_change_pending_second_review", auth.userId, { comments: comment, details: { field, decision, status } });
      return json({ success: true, decisions });
    }

    if (action === "clarify") {
      const fields = Array.isArray(body.fields) ? body.fields.map(String).filter((f: string) => (RECONCILIATION_FIELDS as readonly string[]).includes(f)) : [];
      const comments = String(body.comments || "").trim();
      if (!fields.length || !comments) return json({ error: "Select at least one field and enter clarification comments." }, 400);
      await admin.from("existing_vendor_revalidations").update({ status: "clarification_pending", clarification_fields: fields, clarification_comments: comments, updated_by: auth.userId }).eq("id", id);
      await addExistingVendorEvent(admin, id, "clarification_requested", auth.userId, { fromStatus: revalidation.status, toStatus: "clarification_pending", comments, details: { fields } });
      return json({ success: true });
    }

    if (action === "reconcile") {
      const comments = String(body.comments || "").trim();
      if (!comments) return json({ error: "Reconciliation comments are required." }, 400);
      const unresolved = unresolvedReconciliationFields(revalidation);
      if (unresolved.length) return json({ error: `Resolve all differences before reconciliation: ${unresolved.join(", ")}`, unresolved }, 409);
      await admin.from("existing_vendor_revalidations").update({ status: "reconciled", reconciled_at: new Date().toISOString(), reviewed_by: auth.userId, updated_by: auth.userId }).eq("id", id);
      await addExistingVendorEvent(admin, id, "reconciled", auth.userId, { fromStatus: revalidation.status, toStatus: "reconciled", comments });
      return json({ success: true });
    }

    if (action === "confirm_manual_sync") {
      const sapReference = String(body.sapReference || "").trim();
      const comments = String(body.comments || "").trim();
      if (revalidation.status !== "reconciled") return json({ error: "Only a reconciled record can be marked as synced." }, 409);
      if (!sapReference || !comments) return json({ error: "SAP reference and confirmation comments are required." }, 400);
      await admin.from("existing_vendor_revalidations").update({ status: "synced_to_sap", synced_to_sap_at: new Date().toISOString(), updated_by: auth.userId }).eq("id", id);
      await addExistingVendorEvent(admin, id, "manual_sap_sync_confirmed", auth.userId, { fromStatus: "reconciled", toStatus: "synced_to_sap", comments, details: { sap_reference: sapReference } });
      return json({ success: true });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Reconciliation action failed." }, 400);
  }
});
