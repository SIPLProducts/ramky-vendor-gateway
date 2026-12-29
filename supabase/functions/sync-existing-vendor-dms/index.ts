import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, requireScreen, callSapEndpoint, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import { assertExplicitSapSuccess } from "../_shared/sap-success.ts";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 32768) binary += String.fromCharCode(...bytes.subarray(index, index + 32768));
  return btoa(binary);
}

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
    if (!["reconciled", "synced_to_sap"].includes(revalidation.status)) return json({ error: "Complete reconciliation before DMS synchronization." }, 409);
    const { data: dataVerified, error: reviewError } = await admin.rpc("existing_vendor_record_data_verified", { _id: revalidation.id });
    if (reviewError) throw new Error(reviewError.message);
    if (dataVerified !== true) return json({ error: "Acknowledge every field and complete overall vendor data acknowledgement before DMS synchronization." }, 409);
    const { data: config, error: configError } = await admin.from("sap_api_configs").select("*").eq("name", "Existing Vendor DMS Update").eq("is_active", true).maybeSingle();
    if (configError || !config) return json({ error: configError?.message || "Existing Vendor DMS Update is not configured in SAP API Settings." }, 409);
    const { data: credentials } = await admin.from("sap_api_credentials").select("*").eq("config_id", config.id).maybeSingle();
    const { data: documents, error: documentsError } = await admin.from("existing_vendor_documents").select("*").eq("revalidation_id", revalidation.id).eq("is_current", true);
    if (documentsError) throw new Error(documentsError.message);
    if (!documents?.length) return json({ error: "No current revalidation documents are available for DMS." }, 409);
    const syncedDocuments: { id: string; file_path: string; success: true }[] = [];
    for (const document of documents) {
      const { data: blob, error: downloadError } = await admin.storage.from("existing-vendor-documents").download(document.file_path);
      if (downloadError || !blob) throw new Error(`Could not read ${document.file_name}: ${downloadError?.message || "document unavailable"}`);
      const payload = {
        sap_vendor_code: revalidation.sap_vendor_code,
        LIFNR: revalidation.sap_vendor_code,
        bp_number: revalidation.bp_number,
        document_type: document.document_type,
        file_name: document.file_name,
        mime_type: document.mime_type,
        content_base64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
      };
      const response = await callSapEndpoint(config, credentials, config.update_endpoint || config.endpoint_path, String(config.update_method || config.http_method || "POST").toUpperCase(), payload);
      assertExplicitSapSuccess(response, `DMS upload for ${document.file_name}`);
      syncedDocuments.push({ id: document.id, file_path: document.file_path, success: true });
    }
    await admin.from("existing_vendor_revalidations").update({ status: "completed", dms_synced_at: new Date().toISOString(), completed_at: new Date().toISOString(), updated_by: auth.userId }).eq("id", revalidation.id);
    await addExistingVendorEvent(admin, revalidation.id, "dms_sync_completed", auth.userId, { fromStatus: revalidation.status, toStatus: "completed", details: { document_count: documents.length, documents: syncedDocuments } });
    return json({ success: true, documentCount: documents.length });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Existing-vendor DMS synchronization failed." }, 400);
  }
});
