import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, addExistingVendorEvent, existingCallerClient, requireScreen } from "../_shared/existing-vendor.ts";

import { classifyExistingApproval, readApprovalPages } from "../_shared/existing-vendor-approval-queue.ts";

const stages = new Set(["BUYER", "SCM_MANAGER", "SCM_HEAD", "FINANCE_1", "FINANCE_2", "CEO_OFFICE"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const body = await req.json();
    const id = String(body.id || "");
    const stage = String(body.stage || "");
    const action = String(body.action || "");
    const comments = String(body.comments || "").trim();
    if (!id || !stages.has(stage) || !["approve", "reject"].includes(action) || !comments) return json({ error: "Application, valid stage, action and mandatory comments are required." }, 400);
    const admin = adminClient();
    const { data: revalidation, error } = await admin.from("existing_vendor_revalidations").select("*").eq("id", id).single();
    if (error) throw new Error(error.message);
    if (revalidation.status !== "in_approval" || revalidation.current_stage !== stage) return json({ error: "This application is not pending at your approval stage." }, 409);
    const { data: progress, error: progressError } = await admin.from("existing_vendor_approval_progress").select("*")
      .eq("revalidation_id", id).eq("stage", stage).eq("assigned_to", auth.userId).eq("status", "pending").maybeSingle();
    if (progressError) throw new Error(progressError.message);
    if (!progress) return json({ error: "You are not the assigned approver for this stage." }, 403);
    const permissions: Record<string,string> = { BUYER: 'buyer_approval', SCM_MANAGER: 'scm_manager_approval', SCM_HEAD: 'scm_head_approval', FINANCE_1: 'finance1_approval', FINANCE_2: 'finance2_approval', CEO_OFFICE: 'ceo_approval' };
    await requireScreen(existingCallerClient(req), auth.userId, permissions[stage], revalidation.tenant_id);
    const history = await readApprovalPages<any>((from,to) => admin.from("existing_vendor_approval_progress")
      .select("id,revalidation_id,level_number,stage,status").eq("revalidation_id",id).order("id").range(from,to));
    if (classifyExistingApproval(revalidation, progress, history)?.queue !== 'pending') return json({ error: "Waiting for previous approval. Earlier stages must finish first." }, 409);
    await admin.from("existing_vendor_approval_progress").update({
      status: action === "approve" ? "approved" : "rejected",
      comments,
      acted_by: auth.userId,
      acted_at: new Date().toISOString(),
    }).eq("id", progress.id);

    if (action === "reject") {
      await admin.from("existing_vendor_revalidations").update({ status: "rejected", clarification_comments: comments, reviewed_by: auth.userId, updated_by: auth.userId }).eq("id", id);
      await addExistingVendorEvent(admin, id, "approval_rejected", auth.userId, { fromStatus: "in_approval", toStatus: "rejected", stage, comments });
      return json({ success: true, status: "rejected" });
    }

    const { data: next, error: nextError } = await admin.from("existing_vendor_approval_progress").select("*")
      .eq("revalidation_id", id).eq("status", "pending").gt("level_number", progress.level_number).order("level_number").limit(1).maybeSingle();
    if (nextError) throw new Error(nextError.message);
    const status = next ? "in_approval" : "reconciliation_pending";
    const nextStage = next?.stage || null;
    if (next) await admin.from("existing_vendor_approval_progress").update({ started_at: new Date().toISOString() }).eq("id", next.id);
    await admin.from("existing_vendor_revalidations").update({ status, current_stage: nextStage, updated_by: auth.userId }).eq("id", id);
    await addExistingVendorEvent(admin, id, "approved", auth.userId, { fromStatus: "in_approval", toStatus: status, stage, comments, details: { next_stage: nextStage } });
    return json({ success: true, status, nextStage });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Approval action failed." }, 400);
  }
});
