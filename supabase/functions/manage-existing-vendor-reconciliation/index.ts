import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, requireScreen, hasScreen, lookupSapVendorMaster, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import { RECONCILIATION_FIELDS, unresolvedReconciliationFields } from "../_shared/existing-vendor-reconciliation.ts";

const queueStatuses = ["reconciliation_pending", "under_review", "clarification_pending", "reconciled", "synced_to_sap", "completed"];
const secondReviewFields = new Set(["account_number", "ifsc_code"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const body = await req.json();
    const action = String(body.action || "list");
    const admin = adminClient();

    if (action === "list") {
      const { data: items, error } = await admin.from("existing_vendor_revalidations")
        .select("id,tenant_id,sap_vendor_code,bp_number,vendor_name,company_code,approval_mode,status,current_stage,submitted_at,reconciled_at,synced_to_sap_at,dms_synced_at,updated_at")
        .in("status", queueStatuses).order("updated_at", { ascending: false }).range(0, 999);
      if (error) throw new Error(error.message);
      const visible = [];
      for (const item of items ?? []) {
        if (await hasScreen(admin, auth.userId, "existing_vendor_reconciliation", item.tenant_id)) visible.push(item);
      }
      return json({ items: visible });
    }

    const id = String(body.id || "");
    if (!id) return json({ error: "Revalidation ID is required." }, 400);
    const { data: revalidation, error } = await admin.from("existing_vendor_revalidations").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!revalidation) return json({ error: "Revalidation not found." }, 404);
    await requireScreen(admin, auth.userId, "existing_vendor_reconciliation", revalidation.tenant_id);

    if (action === "detail") {
      const [{ data: documents, error: documentsError }, { data: events, error: eventsError }] = await Promise.all([
        admin.from("existing_vendor_documents").select("*").eq("revalidation_id", id).order("uploaded_at", { ascending: false }),
        admin.from("existing_vendor_revalidation_events").select("*").eq("revalidation_id", id).order("created_at", { ascending: false }).limit(500),
      ]);
      if (documentsError) throw new Error(documentsError.message);
      if (eventsError) throw new Error(eventsError.message);
      return json({ revalidation, documents: documents ?? [], events: events ?? [] });
    }

    if (action === "refresh_sap") {
      const result = await lookupSapVendorMaster(admin, revalidation.tenant_id, revalidation.sap_vendor_code, true, "detail");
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
