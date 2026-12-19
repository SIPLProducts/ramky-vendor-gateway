import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import { corsHeaders, json, adminClient, existingCallerClient, requireScreen, hasScreen, requireExistingBuyerCompany, lookupSapVendorMaster, lookupSapVendorSummary, cacheSapVendorMaster, addExistingVendorEvent } from "../_shared/existing-vendor.ts";
import { invokeFunctionJson } from "../_shared/invoke-function.ts";

const emailPattern = /^\S+@\S+\.\S+$/;
const modes = new Set(["direct_reconciliation", "standard_approval"]);

async function sendEmail(input: any, invitation: any, tenantName: string, senderEmail: string | null, frontendUrl: string) {
  return await invokeFunctionJson("send-existing-vendor-invitation", {
    email: invitation.email,
    token: invitation.token,
    expiresAt: invitation.expires_at,
    vendorName: invitation.vendor_name,
    tenantName,
    sapVendorCode: invitation.sap_vendor_code,
    approvalMode: invitation.revalidation_approval_mode,
    frontendUrl,
    senderEmail,
  });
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
    const action = String(body.action || "");
    const admin = adminClient();

    if (action === "lookup") {
      const requestedTenantId = String(body.tenantId || "");
      const code = String(body.sapVendorCode || "").trim();
      if (!code || code.length > 40) return json({ error: "A valid SAP Vendor Code is required." }, 400);
      await requireScreen(admin, auth.userId, "vendor_invitations_existing");
      const { records } = await lookupSapVendorSummary(admin, code);
      const companyCodes = [...new Set(records.map((record) => String(record.company_code || "")).filter(Boolean))];
      if (!companyCodes.length) return json({ error: "SAP returned no company code for this vendor." }, 404);
      const { data: companies, error: companiesError } = await admin.from("tenants")
        .select("id,name,code").eq("is_active", true).in("code", companyCodes);
      if (companiesError) throw new Error(`Company lookup failed: ${companiesError.message}`);

      const caller = existingCallerClient(req);
      const { data: privileged, error: privilegedError } = await caller.rpc("is_admin_like", { _user_id: auth.userId });
      if (privilegedError) throw new Error("Company access could not be verified.");
      const accessible: { company: any; record: Record<string, any> }[] = [];
      for (const company of companies ?? []) {
        let belongs = privileged === true;
        if (!belongs) {
          const { data: membership, error: membershipError } = await caller.rpc("user_belongs_to_tenant", { _user_id: auth.userId, _tenant_id: company.id });
          if (membershipError) throw new Error("Company access could not be verified.");
          belongs = membership === true;
        }
        if (!belongs || !await hasScreen(admin, auth.userId, "vendor_invitations_existing", company.id)) continue;
        const record = records.find((item) => String(item.company_code || "") === String(company.code));
        if (record) accessible.push({ company, record });
      }
      if (!accessible.length) return json({ error: "The SAP vendor is not linked to a company available to your account." }, 403);
      let selected = requestedTenantId ? accessible.find((item) => item.company.id === requestedTenantId) : undefined;
      if (!selected && accessible.length > 1) return json({ error: "SAP returned multiple accessible companies. Select a Company and retry Lookup." }, 409);
      selected ||= accessible[0];
      await cacheSapVendorMaster(admin, selected.company.id, code, selected.record);
      return json({ success: true, record: selected.record, company: selected.company, cached: false });
    }

    if (action === "create" || action === "create_on_behalf") {
      const onBehalf = action === "create_on_behalf";
      const tenantId = String(body.tenantId || "");
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.sapVendorCode || "").trim();
      const approvalMode = String(body.approvalMode || "");
      const expiryDays = Number(body.expiryDays || 14);
      const frontendUrl = String(body.frontendUrl || "").replace(/\/+$/, "");
      if (!tenantId || !emailPattern.test(email) || !code || !modes.has(approvalMode)) return json({ error: "Company, valid email, SAP Vendor Code and Approval Route are required." }, 400);
      if (![7, 14, 30, 60].includes(expiryDays)) return json({ error: "Link validity must be 7, 14, 30 or 60 days." }, 400);
      if (!frontendUrl) return json({ error: "Portal URL is required." }, 400);
      await requireScreen(admin, auth.userId, "vendor_invitations_existing", tenantId);
      if (onBehalf) await requireExistingBuyerCompany(existingCallerClient(req), auth.userId, tenantId);
      const master = await lookupSapVendorMaster(admin, tenantId, code, body.refresh === true, "summary");
      const { data: duplicates, error: duplicateError } = await admin.from("existing_vendor_revalidations")
        .select("id,status").eq("tenant_id", tenantId).eq("sap_vendor_code", code)
        .not("status", "in", "(completed,cancelled,rejected)").limit(1);
      if (duplicateError) throw new Error(duplicateError.message);
      if (duplicates?.length) return json({ error: "An active revalidation already exists for this SAP Vendor Code and company." }, 409);

      const expiresAt = new Date(Date.now() + expiryDays * 86400000).toISOString();
      const { data: invitation, error: invitationError } = await admin.from("vendor_invitations").insert({
        email,
        token: crypto.randomUUID(),
        expires_at: expiresAt,
        tenant_id: tenantId,
        vendor_name: master.record.vendor_name || String(body.vendorName || "") || null,
        phone_number: String(body.phoneNumber || "") || null,
        created_by: auth.userId,
        created_on_behalf: onBehalf,
        onboarding_type: "existing_vendor",
        sap_vendor_code: code,
        revalidation_approval_mode: approvalMode,
      }).select("*").single();
      if (invitationError) throw new Error(invitationError.message);
      const { data: revalidation, error: revalidationError } = await admin.from("existing_vendor_revalidations").insert({
        invitation_id: invitation.id,
        tenant_id: tenantId,
        buyer_user_id: auth.userId,
        sap_vendor_code: code,
        existing_vendor_code: code,
        existing_vendor_name: master.record.vendor_name,
        bp_number: master.record.bp_number,
        vendor_name: master.record.vendor_name,
        company_code: master.record.company_code,
        approval_mode: approvalMode,
        status: onBehalf ? "draft" : "invited",
        sap_master_snapshot: master.record,
        current_sap_snapshot: master.record,
        created_by: auth.userId,
        updated_by: auth.userId,
      }).select("*").single();
      if (revalidationError) {
        await admin.from("vendor_invitations").delete().eq("id", invitation.id);
        throw new Error(revalidationError.message);
      }
      await addExistingVendorEvent(admin, revalidation.id, onBehalf ? "on_behalf_started" : "invitation_created", auth.userId, { toStatus: onBehalf ? "draft" : "invited", details: { approval_mode: approvalMode, on_behalf: onBehalf } });
      if (onBehalf) return json({ success: true, invitation, revalidation, emailSent: false, onBehalf: true });
      const { data: tenant } = await admin.from("tenants").select("name").eq("id", tenantId).maybeSingle();
      const emailResult = await sendEmail(body, invitation, tenant?.name || "Vyapaar Portal", auth.email, frontendUrl);
      await admin.from("vendor_invitations").update({ email_sent_at: emailResult.ok ? new Date().toISOString() : null }).eq("id", invitation.id);
      return json({ success: true, invitation, revalidation, emailSent: emailResult.ok, emailError: emailResult.error });
    }

    if (action === "resend" || action === "cancel") {
      const invitationId = String(body.invitationId || "");
      if (!invitationId) return json({ error: "Invitation ID is required." }, 400);
      const { data: invitation, error } = await admin.from("vendor_invitations").select("*").eq("id", invitationId).eq("onboarding_type", "existing_vendor").maybeSingle();
      if (error || !invitation) return json({ error: error?.message || "Invitation not found." }, 404);
      await requireScreen(admin, auth.userId, "vendor_invitations_existing", invitation.tenant_id);
      const { data: revalidation, error: rError } = await admin.from("existing_vendor_revalidations").select("*").eq("invitation_id", invitation.id).single();
      if (rError) throw new Error(rError.message);
      if (action === "cancel") {
        if (!["invited", "draft"].includes(revalidation.status)) return json({ error: "Submitted revalidation evidence cannot be cancelled from Invitations." }, 409);
        await admin.from("existing_vendor_revalidations").update({ status: "cancelled", updated_by: auth.userId }).eq("id", revalidation.id);
        await addExistingVendorEvent(admin, revalidation.id, "invitation_cancelled", auth.userId, { fromStatus: revalidation.status, toStatus: "cancelled" });
        return json({ success: true });
      }
      if (invitation.created_on_behalf) return json({ error: "On-behalf drafts do not send invitation emails." }, 409);
      const expiryDays = Number(body.expiryDays || 14);
      if (![7, 14, 30, 60].includes(expiryDays)) return json({ error: "Invalid link validity." }, 400);
      const expiresAt = new Date(Date.now() + expiryDays * 86400000).toISOString();
      await admin.from("vendor_invitations").update({ expires_at: expiresAt }).eq("id", invitation.id);
      const frontendUrl = String(body.frontendUrl || "").replace(/\/+$/, "");
      const { data: tenant } = await admin.from("tenants").select("name").eq("id", invitation.tenant_id).maybeSingle();
      const emailResult = await sendEmail(body, { ...invitation, expires_at: expiresAt }, tenant?.name || "Vyapaar Portal", auth.email, frontendUrl);
      await addExistingVendorEvent(admin, revalidation.id, "invitation_resent", auth.userId, { details: { email_sent: emailResult.ok } });
      return json({ success: emailResult.ok, emailSent: emailResult.ok, error: emailResult.error, expiresAt });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Existing-vendor invitation failed." }, 400);
  }
});
