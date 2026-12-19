import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, requireScreen, callSapEndpoint, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import { assertExplicitSapSuccess } from "../_shared/sap-success.ts";
import { normalizedValue } from "../_shared/existing-vendor-reconciliation.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const { id } = await req.json();
    const admin = adminClient();
    const { data: revalidation, error } = await admin.from("existing_vendor_revalidations").select("*").eq("id", String(id || "")).maybeSingle();
    if (error || !revalidation) return json({ error: error?.message || "Revalidation not found." }, 404);
    await requireScreen(admin, auth.userId, "existing_vendor_reconciliation", revalidation.tenant_id);
    if (revalidation.status !== "reconciled") return json({ error: "Complete reconciliation before the SAP update." }, 409);
    const { data: config, error: configError } = await admin.from("sap_api_configs").select("*").eq("name", "Existing Vendor Update").eq("is_active", true).maybeSingle();
    if (configError || !config) return json({ error: configError?.message || "Existing Vendor Update is not configured in SAP API Settings." }, 409);
    const { data: credentials, error: credentialError } = await admin.from("sap_api_credentials").select("*").eq("config_id", config.id).maybeSingle();
    if (credentialError) throw new Error(credentialError.message);
    const decisions = revalidation.reconciliation_decisions || {};
    const changes: Record<string, unknown> = { sap_vendor_code: revalidation.sap_vendor_code, LIFNR: revalidation.sap_vendor_code, bp_number: revalidation.bp_number };
    for (const [field, decision] of Object.entries<any>(decisions)) {
      if (decision.status === "confirmed" && decision.decision === "accept_vendor") changes[field] = normalizedValue(revalidation.vendor_submitted_data, field as any);
    }
    const response = await callSapEndpoint(config, credentials, config.update_endpoint || config.endpoint_path, String(config.update_method || config.http_method || "PUT").toUpperCase(), changes);
    assertExplicitSapSuccess(response, "Existing-vendor SAP update");
    await admin.from("existing_vendor_revalidations").update({ status: "synced_to_sap", synced_to_sap_at: new Date().toISOString(), updated_by: auth.userId }).eq("id", revalidation.id);
    await addExistingVendorEvent(admin, revalidation.id, "automated_sap_sync_completed", auth.userId, { fromStatus: "reconciled", toStatus: "synced_to_sap", details: { response } });
    return json({ success: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Existing-vendor SAP update failed." }, 400);
  }
});
