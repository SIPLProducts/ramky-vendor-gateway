import { z } from "npm:zod@3.25.76";
import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, requireScreen, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import { toDmsPath, uploadDmsBatch } from "./transport.ts";
import { dmsFileName } from "./filename.ts";

const Body = z.object({
  id: z.string().uuid(),
  documentIds: z.array(z.string().uuid()).min(1).refine(ids => new Set(ids).size === ids.length, "Select each document only once."),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
}).strict();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 32768) binary += String.fromCharCode(...bytes.subarray(index, index + 32768));
  return btoa(binary);
}

async function readPages(admin: any, table: string, id: string, current = false): Promise<any[]> {
  const rows: any[] = [];
  for (;;) {
    let query = admin.from(table).select("*").eq("revalidation_id", id).order("id", { ascending: true }).range(rows.length, rows.length + 199);
    if (current) query = query.eq("is_current", true);
    const { data, error } = await query;
    if (error) throw new Error("Could not read current documents or saved DMS confirmations.");
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
function confirmed(doc: any, events: any[]) {
  return !!doc.uploaded_at && events.some(event => event.action === "dms_sync_completed" && Date.parse(event.created_at) >= Date.parse(doc.uploaded_at) &&
    Array.isArray(event.details?.documents) && event.details.documents.some((file: any) => file.id === doc.id && file.file_path === doc.file_path && file.success === true));
}
const versions = (docs: any[]) => JSON.stringify(docs.map(doc => [doc.id, doc.file_path, doc.uploaded_at]));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  let sapConfirmed = false;
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: "A valid vendor, current document selection and saved review timestamp are required." }, 400);
    const { id, documentIds, expectedUpdatedAt } = parsed.data;
    const admin = adminClient();
    const { data: record, error } = await admin.from("existing_vendor_revalidations").select("*").eq("id", id).maybeSingle();
    if (error || !record) return json({ error: "Existing Vendor review not found." }, 404);
    await requireScreen(admin, auth.userId, "existing_vendor_reconciliation", record.tenant_id);
    if (record.updated_at !== expectedUpdatedAt) return json({ error: "The saved review changed. Refresh it before sending documents." }, 409);
    if (!["reconciliation_pending", "under_review", "reconciled", "synced_to_sap", "completed"].includes(record.status)) return json({ error: "Complete vendor data acknowledgement before DMS synchronization." }, 409);
    const { data: verified, error: reviewError } = await admin.rpc("existing_vendor_record_data_verified", { _id: id });
    if (reviewError) throw new Error("Could not verify the saved vendor review.");
    if (verified !== true) return json({ error: "Acknowledge every field and complete overall vendor data acknowledgement before DMS synchronization." }, 409);
    if (!record.sap_vendor_code) return json({ error: "The saved SAP Vendor Code is missing." }, 409);
    const documents = await readPages(admin, "existing_vendor_documents", id, true);
    const selected = documentIds.map(docId => documents.find(doc => doc.id === docId));
    if (selected.some(doc => !doc || !doc.file_path || !doc.uploaded_at)) return json({ error: "Select only current documents belonging to this vendor. Refresh changed document versions." }, 409);
    // Preserve historic completed records rather than sending their documents again.
    if (record.status === "completed" && record.dms_synced_at) return json({ success: true, completed: true, documentCount: 0, message: "This vendor already has a saved completed DMS sync." });
    const events = await readPages(admin, "existing_vendor_revalidation_events", id);
    const pending = selected.filter(doc => !confirmed(doc, events));
    const FILE_UPLOAD = [];
    for (const doc of pending) {
      const { data: blob, error: downloadError } = await admin.storage.from("existing-vendor-documents").download(doc.file_path);
      if (downloadError || !blob || !blob.size) throw new Error(`Could not read ${doc.file_name || "selected document"}. No documents were sent.`);
      const fileName = dmsFileName(doc.file_name, doc.file_path);
      FILE_UPLOAD.push({ FILE: bytesToBase64(new Uint8Array(await blob.arrayBuffer())), FILE_PATH: toDmsPath(fileName), FILE_NAME: fileName });
    }
    // Reject stale selections before starting an external upload.
    const before = await readPages(admin, "existing_vendor_documents", id, true);
    if (versions(before) !== versions(documents)) return json({ error: "Current document versions changed. Refresh before sending." }, 409);
    let message = "Selected document versions already have saved SAP confirmations.";
    let rows: any[] = [];
    if (FILE_UPLOAD.length) {
      const result = await uploadDmsBatch(admin, { BP_LIFNR: record.sap_vendor_code, FILE_UPLOAD });
      sapConfirmed = true; message = result.message; rows = result.rows;
    }
    const { data: latest, error: latestError } = await admin.from("existing_vendor_revalidations").select("*").eq("id", id).maybeSingle();
    const currentDocs = await readPages(admin, "existing_vendor_documents", id, true);
    const { data: stillVerified, error: verifyError } = await admin.rpc("existing_vendor_record_data_verified", { _id: id });
    if (latestError || !latest || latest.updated_at !== record.updated_at || verifyError || stillVerified !== true || versions(currentDocs) !== versions(documents)) {
      throw new Error("The saved review or current document versions changed during synchronization.");
    }
    if (pending.length) {
      await addExistingVendorEvent(admin, id, "dms_sync_completed", auth.userId, { fromStatus: record.status, toStatus: record.status,
        details: { document_count: pending.length, documents: pending.map(doc => ({ id: doc.id, file_path: doc.file_path, success: true })), sap_rows: rows } });
    }
    const savedEvents = await readPages(admin, "existing_vendor_revalidation_events", id);
    const completed = currentDocs.length > 0 && currentDocs.every(doc => confirmed(doc, savedEvents));
    if (completed) {
      const stamp = new Date().toISOString();
      const { data: saved, error: saveError } = await admin.from("existing_vendor_revalidations").update({ status: "completed", dms_synced_at: stamp, completed_at: stamp, updated_by: auth.userId })
        .eq("id", id).eq("updated_at", record.updated_at).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("The portal could not save the overall DMS status.");
      await addExistingVendorEvent(admin, id, "dms_review_completed", auth.userId, { fromStatus: record.status, toStatus: "completed", details: { document_count: currentDocs.length } });
    }
    return json({ success: true, completed, documentCount: pending.length, sapRows: rows, documents: FILE_UPLOAD.map(file => ({ fileName: file.FILE_NAME })), message: completed ? "All current documents are confirmed. Existing Vendor review completed." : `${message} Other current documents remain Pending.` });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Existing-vendor DMS synchronization failed.";
    return json({ error: sapConfirmed ? `SAP confirmed the upload, but the portal could not finish saving it. Check SAP before retrying. ${message}` : message }, 400);
  }
});
