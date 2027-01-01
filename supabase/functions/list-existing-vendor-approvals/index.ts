import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, existingCallerClient, hasScreen } from "../_shared/existing-vendor.ts";
import { idBatches } from "../_shared/batched-query.ts";
import { readApprovalPages, classifyExistingApproval } from "../_shared/existing-vendor-approval-queue.ts";

const stages = new Set(["BUYER", "SCM_MANAGER", "SCM_HEAD", "FINANCE_1", "FINANCE_2", "CEO_OFFICE"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const { stage } = await req.json();
    if (!stages.has(stage)) return json({ error: "Invalid approval stage." }, 400);
    const admin = adminClient();
    const caller = existingCallerClient(req);
    const permissions: Record<string,string> = { BUYER: 'buyer_approval', SCM_MANAGER: 'scm_manager_approval', SCM_HEAD: 'scm_head_approval', FINANCE_1: 'finance1_approval', FINANCE_2: 'finance2_approval', CEO_OFFICE: 'ceo_approval' };
    const progress = await readApprovalPages<any>((from,to) => admin.from("existing_vendor_approval_progress")
      .select("id,revalidation_id,level_number,stage,status,started_at,created_at")
      .eq("assigned_to", auth.userId).eq("stage", stage).eq("status", "pending")
      .order("created_at", { ascending: false }).order("id").range(from,to));
    const items: any[] = []; const allProgress: any[] = [];
    for (const batch of idBatches(progress.map(p => p.revalidation_id))) {
      items.push(...await readApprovalPages<any>((from,to) => admin.from("existing_vendor_revalidations")
        .select("id,tenant_id,sap_vendor_code,bp_number,vendor_name,status,current_stage,submitted_at,vendor_submitted_data,approval_mode,existing_vendor_ref_number")
        .in("id",batch).order("submitted_at", { ascending: false }).order("id").range(from,to)));
      allProgress.push(...await readApprovalPages<any>((from,to) => admin.from("existing_vendor_approval_progress")
        .select("id,revalidation_id,level_number,stage,status").in("revalidation_id",batch).order("id").range(from,to)));
    }
    const scope = new Map<string,boolean>(); const result: any[] = [];
    for (const record of items) {
      const company = record.tenant_id;
      if (!scope.has(company)) scope.set(company, await hasScreen(caller, auth.userId, permissions[stage], company));
      if (!scope.get(company)) continue;
      const assigned = progress.find(p => p.revalidation_id === record.id);
      const classification = classifyExistingApproval(record, assigned, allProgress);
      if (classification) result.push({ ...record, ...classification, progress: assigned });
    }
    return json({ items: result });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not load existing-vendor approvals." }, 400);
  }
});
