import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient } from "../_shared/existing-vendor.ts";
import { readInBatches } from "../_shared/batched-query.ts";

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
    const { data: progress, error } = await admin.from("existing_vendor_approval_progress")
      .select("id,revalidation_id,level_number,stage,started_at,created_at")
      .eq("assigned_to", auth.userId).eq("stage", stage).eq("status", "pending").order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);
    const ids = (progress ?? []).map((p: any) => p.revalidation_id);
    const items = ids.length ? await readInBatches(ids, async (batch, from, to) => await admin.from("existing_vendor_revalidations")
      .select("id,tenant_id,sap_vendor_code,bp_number,vendor_name,status,current_stage,submitted_at,vendor_submitted_data,approval_mode")
      .in("id", batch).range(from, to)) : [];
    const progressMap = new Map((progress ?? []).map((p: any) => [p.revalidation_id, p]));
    return json({ items: items.filter((r: any) => r.status === "in_approval" && r.current_stage === stage).map((r: any) => ({ ...r, progress: progressMap.get(r.id) })) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not load existing-vendor approvals." }, 400);
  }
});
