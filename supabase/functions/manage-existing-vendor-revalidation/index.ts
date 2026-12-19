import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, existingCallerClient, revalidationForVendorToken, revalidationForBuyer, seedExistingVendorApproval, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import {
  EXISTING_DOCUMENT_TYPES,
  assertRegistrationClarificationScope,
  documentClarificationSection,
  existingIdentityFields,
  existingSubmissionError,
} from "../_shared/existing-vendor-registration.ts";

const editableStatuses = new Set(["invited", "draft", "clarification_pending"]);

const clarificationSections: Record<string, string[]> = {
  pan: ["pan", "legal_name"], gst: ["gst", "gstin", "legal_name", "trade_name"],
  msme: ["msme", "msme_number", "legal_name"], bank: ["bank", "account_number", "ifsc_code", "legal_name"],
};
function sectionAllowed(revalidation: any, section: string): boolean {
  if (revalidation.status !== "clarification_pending") return true;
  const fields = revalidation.clarification_fields || [];
  return fields.includes(section) || (clarificationSections[section] || []).some((field) => fields.includes(field));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return authErrorResponse(auth, corsHeaders);
  try {
    const body = await req.json();
    const token = String(body.token || "");
    const onBehalfOf = String(body.onBehalfOf || "");
    const action = String(body.action || "get");
    if ((!token && !onBehalfOf) || (token && onBehalfOf) || (onBehalfOf && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(onBehalfOf))) return json({ error: "A valid invitation reference is required." }, 400);
    const admin = adminClient();
    const { invitation, revalidation } = onBehalfOf ? await revalidationForBuyer(admin, onBehalfOf, auth.userId, existingCallerClient(req)) : await revalidationForVendorToken(admin, token, auth.userId, auth.email);
    if (revalidation.status === "cancelled") return json({ error: "This revalidation invitation has been cancelled." }, 410);

    if (action === "get") {
      const { data: documents, error } = await admin.from("existing_vendor_documents").select("*").eq("revalidation_id", revalidation.id).eq("is_current", true).order("uploaded_at", { ascending: false });
      if (error) throw new Error(error.message);
      return json({ success: true, invitation, revalidation, documents: documents ?? [] });
    }

    if (!editableStatuses.has(revalidation.status)) return json({ error: "This revalidation is submitted and is read-only." }, 409);

    if (action === "save") {
      const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
      const results = body.kycResults && typeof body.kycResults === "object" && !Array.isArray(body.kycResults) ? body.kycResults : {};
      if (JSON.stringify(data).length > 500000 || JSON.stringify(results).length > 1000000) return json({ error: "Draft data is too large." }, 413);
      assertRegistrationClarificationScope(revalidation, data);
      const nextStatus = revalidation.status === "invited" ? "draft" : revalidation.status;
      const { data: updated, error } = await admin.from("existing_vendor_revalidations").update({
        ...(!onBehalfOf ? { vendor_user_id: auth.userId } : {}),
        ...existingIdentityFields(revalidation),
        vendor_submitted_data: data,
        kyc_api_results: results,
        submit_comments: String(body.submitComments || "") || null,
        status: nextStatus,
        updated_by: auth.userId,
      }).eq("id", revalidation.id).select("*").single();
      if (error) throw new Error(error.message);
      await admin.from("vendor_invitations").update({ ...(!onBehalfOf ? { user_id: auth.userId } : {}), used_at: invitation.used_at || new Date().toISOString() }).eq("id", invitation.id);
      await addExistingVendorEvent(admin, revalidation.id, "draft_saved", auth.userId, { fromStatus: revalidation.status, toStatus: nextStatus });
      return json({ success: true, revalidation: updated });
    }

    if (action === "save_document") {
      const doc = body.document || {};
      const type = String(doc.document_type || "");
      const filePath = String(doc.file_path || "");
      const fileName = String(doc.file_name || "");
      if (!EXISTING_DOCUMENT_TYPES.has(type) || !fileName || !filePath.startsWith(`${revalidation.id}/${type}/`) || filePath.includes("..")) {
        return json({ error: "Invalid existing-vendor document metadata." }, 400);
      }
      if (!sectionAllowed(revalidation, documentClarificationSection(type))) return json({ error: `The ${type.replaceAll("_", " ")} document was not reopened for clarification.` }, 403);
      const { data: saved, error } = await admin.from("existing_vendor_documents").insert({
        revalidation_id: revalidation.id,
        document_type: type,
        file_name: fileName,
        file_path: filePath,
        file_size: Number(doc.file_size) || null,
        mime_type: String(doc.mime_type || "") || null,
        is_current: true,
        uploaded_by: auth.userId,
      }).select("*").single();
      if (error) throw new Error(error.message);
      const { error: archiveError } = await admin.from("existing_vendor_documents").update({ is_current: false }).eq("revalidation_id", revalidation.id).eq("document_type", type).eq("is_current", true).neq("id", saved.id);
      if (archiveError) {
        await admin.from("existing_vendor_documents").delete().eq("id", saved.id);
        throw new Error(archiveError.message);
      }
      await addExistingVendorEvent(admin, revalidation.id, "document_saved", auth.userId, { details: { document_type: type, file_name: fileName } });
      return json({ success: true, document: saved });
    }

    if (action === "submit") {
      const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : revalidation.vendor_submitted_data;
      const results = body.kycResults && typeof body.kycResults === "object" && !Array.isArray(body.kycResults) ? body.kycResults : revalidation.kyc_api_results;
      assertRegistrationClarificationScope(revalidation, data);
      const { data: documentRows, error: documentError } = await admin.from("existing_vendor_documents").select("document_type").eq("revalidation_id", revalidation.id).eq("is_current", true);
      if (documentError) throw new Error(documentError.message);
      const documents = new Set((documentRows || []).map((document: any) => String(document.document_type)));
      const submissionError = existingSubmissionError(data, results, body, documents);
      if (submissionError) return json({ error: submissionError }, 409);

      let status = "reconciliation_pending";
      let stage: string | null = null;
      if (revalidation.approval_mode === "standard_approval") {
        const seeded = await seedExistingVendorApproval(admin, revalidation, invitation, data, auth.userId);
        status = seeded.firstStage ? "in_approval" : "reconciliation_pending";
        stage = seeded.firstStage;
      }
      const { data: updated, error } = await admin.from("existing_vendor_revalidations").update({
        ...(!onBehalfOf ? { vendor_user_id: auth.userId } : {}),
        ...existingIdentityFields(revalidation),
        vendor_submitted_data: data,
        kyc_api_results: results,
        submit_comments: String(body.submitComments || "") || null,
        status,
        current_stage: stage,
        submitted_at: new Date().toISOString(),
        clarification_fields: [],
        clarification_comments: null,
        updated_by: auth.userId,
      }).eq("id", revalidation.id).select("*").single();
      if (error) throw new Error(error.message);
      await admin.from("vendor_invitations").update({ used_at: new Date().toISOString(), ...(!onBehalfOf ? { user_id: auth.userId } : {}) }).eq("id", invitation.id);
      await addExistingVendorEvent(admin, revalidation.id, "submitted", auth.userId, { fromStatus: revalidation.status, toStatus: status, stage, comments: String(body.submitComments || "") || null, details: { approval_mode: revalidation.approval_mode, registration_form: data.formFormat || "legacy_kyc" } });
      return json({ success: true, revalidation: updated });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Revalidation request failed." }, 400);
  }
});
