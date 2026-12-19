import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { corsHeaders, json, adminClient, invitationForToken, requireScreen } from "../_shared/existing-vendor.ts";
import { requireAuthenticatedUser, authErrorResponse } from "../_shared/auth.ts";
import nodemailer from "npm:nodemailer@6.9.14";

const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  if (req.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const email = String(body.email || "").trim();
    const token = String(body.token || "").trim();
    const frontendUrl = String(body.frontendUrl || req.headers.get("origin") || "").replace(/\/+$/, "");
    if (!/^\S+@\S+\.\S+$/.test(email) || !token || !frontendUrl) return json({ success: false, error: "Valid email, token and portal URL are required." }, 400);

    const admin = adminClient();
    const invitation = await invitationForToken(admin, token);
    if (String(invitation.email).toLowerCase() !== email.toLowerCase()) return json({ success: false, error: "Invitation email does not match the secure token." }, 400);
    const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!bearer || bearer !== Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) {
      const auth = await requireAuthenticatedUser(req);
      if (!auth.ok) return authErrorResponse(auth, corsHeaders);
      await requireScreen(admin, auth.userId, "vendor_invitations_existing", invitation.tenant_id);
    }
    const senderEmail = String(body.senderEmail || "").trim().toLowerCase();
    let smtpConfig: any = null;
    if (senderEmail) {
      const { data } = await admin.from("smtp_email_configs")
        .select("smtp_host,smtp_port,encryption,smtp_username,app_password,user_email,from_name,is_active")
        .ilike("user_email", senderEmail).eq("is_active", true).maybeSingle();
      smtpConfig = data;
    }
    if (!smtpConfig?.app_password) {
      const { data } = await admin.from("smtp_email_configs")
        .select("smtp_host,smtp_port,encryption,smtp_username,app_password,user_email,from_name,is_active")
        .eq("is_active", true).not("app_password", "is", null).order("updated_at", { ascending: false }).limit(1).maybeSingle();
      smtpConfig = data;
    }
    if (!smtpConfig?.app_password) return json({ success: false, error: "No active SMTP configuration found. Add one under Email Configuration." }, 200);
    const host = String(smtpConfig.smtp_host || "").trim();
    const port = Number(smtpConfig.smtp_port || 587);
    const user = String(smtpConfig.smtp_username || smtpConfig.user_email || "").trim();
    const pass = String(smtpConfig.app_password).replace(/\s+/g, "");
    const transporter = nodemailer.createTransport({ host, port, secure: String(smtpConfig.encryption || "tls").toLowerCase() === "ssl", auth: { user, pass } });
    const link = `${frontendUrl}/revalidate-vendor?token=${encodeURIComponent(token)}`;
    const vendorName = String(body.vendorName || "Business Partner");
    const companyName = String(body.tenantName || "Vyapaar Portal");
    const sapCode = String(body.sapVendorCode || "");
    const routeLabel = body.approvalMode === "standard_approval" ? "Standard Approval" : "Direct To Reconciliation";
    const expiry = body.expiresAt ? new Date(body.expiresAt).toLocaleDateString("en-GB") : "";
    const fromName = String(smtpConfig.from_name || "Vyapaar Portal").replace(/[<>"]/g, "");
    const from = `${fromName} <${String(smtpConfig.user_email || user)}>`;
    await transporter.sendMail({
      from,
      to: email,
      subject: `Existing Vendor KYC Revalidation — ${companyName}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden"><div style="background:#1e3a5f;color:#fff;padding:24px"><h1 style="font-size:22px;margin:0">Existing Vendor KYC Revalidation</h1></div><div style="padding:28px;color:#334155;line-height:1.6"><p>Dear ${escapeHtml(vendorName)},</p><p>${escapeHtml(companyName)} invites you to revalidate the KYC details for SAP Vendor Code <strong>${escapeHtml(sapCode)}</strong>.</p><p>Please verify your PAN, GST, MSME/Udyam and bank documents. Approval route: <strong>${routeLabel}</strong>.</p><p><a href="${link}" style="display:inline-block;background:#1e3a5f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:6px">Start Revalidation</a></p><p style="font-size:13px">This secure link expires on ${escapeHtml(expiry)}. If the button does not work, copy this link:<br>${escapeHtml(link)}</p></div></div>`,
    });
    return json({ success: true });
  } catch (error) {
    return json({ success: false, error: error instanceof Error ? error.message : "Invitation email failed." }, 200);
  }
});
