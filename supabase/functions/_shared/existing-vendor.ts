import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2.120.0/cors";
import { selectBuyerFlow } from "./approval-routing.ts";

export { corsHeaders };

export function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function adminClient(): any {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Backend service configuration is unavailable.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function hasScreen(admin: any, userId: string, screenKey: string, tenantId?: string | null): Promise<boolean> {
  const { data, error } = await admin.rpc("can_access_screen", {
    _user_id: userId,
    _screen_key: screenKey,
    _tenant_id: tenantId ?? null,
  });
  if (error) throw new Error(`Permission lookup failed: ${error.message}`);
  return data === true;
}

export async function requireScreen(admin: any, userId: string, screenKey: string, tenantId?: string | null): Promise<void> {
  if (!await hasScreen(admin, userId, screenKey, tenantId)) {
    throw new Error("You do not have permission for this vendor process.");
  }
}

export function safeFileName(value: string): string {
  const cleaned = value.replace(/[\r\n"\\/]/g, "").replace(/\s+/g, "_").replace(/[^A-Za-z0-9._-]/g, "");
  return cleaned.slice(-160) || "document";
}

export async function addExistingVendorEvent(
  admin: any,
  revalidationId: string,
  action: string,
  actedBy: string | null,
  options: { fromStatus?: string | null; toStatus?: string | null; stage?: string | null; comments?: string | null; details?: Record<string, unknown> } = {},
): Promise<void> {
  const { error } = await admin.from("existing_vendor_revalidation_events").insert({
    revalidation_id: revalidationId,
    action,
    acted_by: actedBy,
    from_status: options.fromStatus ?? null,
    to_status: options.toStatus ?? null,
    stage: options.stage ?? null,
    comments: options.comments ?? null,
    details: options.details ?? {},
  });
  if (error) throw new Error(`Could not record audit history: ${error.message}`);
}

export async function invitationForToken(admin: any, token: string): Promise<any> {
  const { data, error } = await admin.from("vendor_invitations")
    .select("id,email,token,expires_at,used_at,user_id,tenant_id,created_by,vendor_name,onboarding_type,sap_vendor_code,revalidation_approval_mode,created_on_behalf")
    .eq("token", token).maybeSingle();
  if (error) throw new Error(`Invitation lookup failed: ${error.message}`);
  if (!data || data.onboarding_type !== "existing_vendor") throw new Error("Invalid existing-vendor invitation link.");
  if (data.created_on_behalf) throw new Error("This revalidation must be opened by its creating buyer from Invitations.");
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) throw new Error("This invitation link has expired. Please ask your buyer to resend it.");
  return data;
}

export async function revalidationForVendorToken(admin: any, token: string, userId: string, userEmail?: string | null): Promise<{ invitation: any; revalidation: any }> {
  const invitation = await invitationForToken(admin, token);
  const invitedEmail = String(invitation.email || "").toLowerCase();
  if (invitation.user_id && invitation.user_id !== userId) throw new Error("This invitation belongs to a different user.");
  if (userEmail && invitedEmail !== userEmail.toLowerCase()) throw new Error("This invitation belongs to a different email address.");
  const { data: revalidation, error } = await admin.from("existing_vendor_revalidations")
    .select("*").eq("invitation_id", invitation.id).maybeSingle();
  if (error) throw new Error(`Revalidation lookup failed: ${error.message}`);
  if (!revalidation) throw new Error("Existing-vendor revalidation was not prepared for this invitation.");
  if (revalidation.vendor_user_id && revalidation.vendor_user_id !== userId) throw new Error("This revalidation belongs to a different user.");
  return { invitation, revalidation };
}

export const EXISTING_APPROVAL_STAGES = [
  { stage: "BUYER", userColumn: "buyer_user_id", skipColumn: null },
  { stage: "SCM_MANAGER", userColumn: "scm_manager_user_id", skipColumn: "skip_scm_manager" },
  { stage: "SCM_HEAD", userColumn: "scm_head_user_id", skipColumn: "skip_scm_head" },
  { stage: "FINANCE_1", userColumn: "finance_1_user_id", skipColumn: "skip_finance_1" },
  { stage: "FINANCE_2", userColumn: "finance_2_user_id", skipColumn: "skip_finance_2" },
  { stage: "CEO_OFFICE", userColumn: "ceo_office_user_id", skipColumn: "skip_ceo_office" },
] as const;

export function existingCallerClient(req: Request): any {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
}

export async function requireExistingBuyerCompany(caller: any, userId: string, tenantId: string): Promise<void> {
  await requireScreen(caller, userId, "vendor_invitations_existing", tenantId);
  const membership = await caller.rpc("user_belongs_to_tenant", { _user_id: userId, _tenant_id: tenantId });
  const privileged = await caller.rpc("is_admin_like", { _user_id: userId });
  if (membership.error || privileged.error) throw new Error("Company access could not be verified.");
  if (membership.data !== true && privileged.data !== true) throw new Error("You no longer have access to this company.");
}

export async function revalidationForBuyer(admin: any, invitationId: string, userId: string, caller = admin) {
  const { data: invitation, error } = await admin.from("vendor_invitations").select("*").eq("id", invitationId).maybeSingle();
  if (error) throw new Error("Invitation lookup failed.");
  if (!invitation || invitation.onboarding_type !== "existing_vendor" || invitation.created_on_behalf !== true || invitation.created_by !== userId) throw new Error("This on-behalf draft belongs to a different buyer.");
  if (new Date(invitation.expires_at).getTime() <= Date.now()) throw new Error("This on-behalf draft has expired.");
  await requireExistingBuyerCompany(caller, userId, invitation.tenant_id);
  const { data: revalidation, error: recordError } = await admin.from("existing_vendor_revalidations").select("*").eq("invitation_id", invitation.id).maybeSingle();
  if (recordError || !revalidation || revalidation.buyer_user_id !== userId) throw new Error("The on-behalf revalidation could not be found.");
  return { invitation, revalidation };
}

export function buyerAutoApproval(invitation: any, submittingUserId?: string): boolean {
  return invitation.created_on_behalf === true && !!submittingUserId && invitation.created_by === submittingUserId;
}

export async function seedExistingVendorApproval(admin: any, revalidation: any, invitation: any, submittedData: any, submittingUserId?: string): Promise<{ firstStage: string | null; count: number }> {
  const buyerUserId = invitation.created_by || revalidation.buyer_user_id;
  if (!buyerUserId) throw new Error("The inviting buyer is not assigned to this revalidation.");
  const { data: flows, error } = await admin.from("buyer_approval_flows").select("*").eq("buyer_user_id", buyerUserId);
  if (error) throw new Error(`Approval matrix lookup failed: ${error.message}`);
  const flow: any = selectBuyerFlow(flows ?? [], revalidation.tenant_id);
  if (!flow) throw new Error("No unambiguous approval matrix is configured for this buyer and company.");

  const rows: Record<string, unknown>[] = [];
  let level = 0;
  for (const def of EXISTING_APPROVAL_STAGES) {
    if (def.stage === "CEO_OFFICE" && !(submittedData?.msme?.registered || submittedData?.isMsmeRegistered)) continue;
    const assignedTo = def.stage === "BUYER" ? buyerUserId : flow[def.userColumn];
    const skipped = def.skipColumn ? flow[def.skipColumn] === true : false;
    if (!assignedTo || skipped) continue;
    level += 1;
    rows.push({
      revalidation_id: revalidation.id,
      level_number: level,
      stage: def.stage,
      assigned_to: assignedTo,
      status: def.stage === "BUYER" && buyerAutoApproval(invitation, submittingUserId) ? "approved" : "pending",
      ...(def.stage === "BUYER" && buyerAutoApproval(invitation, submittingUserId) ? { acted_by: submittingUserId, acted_at: new Date().toISOString(), comments: "Auto-approved: submitted by buyer on behalf of vendor" } : {}),
      started_at: null,
    });
  }
  if (!rows.length) throw new Error("The approval matrix has no active approval stages for this revalidation.");
  const firstPending = rows.find((row) => row.status === "pending");
  if (firstPending) firstPending.started_at = new Date().toISOString();
  const { error: deleteError } = await admin.from("existing_vendor_approval_progress").delete().eq("revalidation_id", revalidation.id);
  if (deleteError) throw new Error(`Could not reset approval routing: ${deleteError.message}`);
  const { error: insertError } = await admin.from("existing_vendor_approval_progress").insert(rows);
  if (insertError) throw new Error(`Could not create approval routing: ${insertError.message}`);
  return { firstStage: firstPending ? String(firstPending.stage) : null, count: rows.length };
}

function pick(source: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
  }
  return null;
}

export type ExistingVendorLookupMode = "summary" | "detail";

export function existingVendorRequestPayload(sapVendorCode: string, mode: ExistingVendorLookupMode): Record<string, string> {
  return {
    VEND_CODE: sapVendorCode.trim(),
    LINK_GET: mode === "summary" ? "X" : "",
    DETAIL_GET: mode === "detail" ? "X" : "",
  };
}

export function normalizeSapVendorRecord(input: any, requestedCode?: string): Record<string, any> {
  const source = (input?.master_data && typeof input.master_data === "object" ? { ...input.master_data, ...input } : input) ?? {};
  return {
    sap_vendor_code: requestedCode?.trim() || pick(source, ["sap_vendor_code", "LIFNR", "SAP_VENDOR_CODE", "VENDOR_CODE", "VEND_CODE", "vendorCode", "bpartner"]),
    bp_number: pick(source, ["bp_number", "PARTNER", "BP_NUMBER", "BUSINESS_PARTNER", "bpNumber", "bpartner"]),
    vendor_name: pick(source, ["vendor_name", "NAME1", "VEND_NAME", "VENDOR_NAME", "LEGAL_NAME", "name", "name1"]),
    company_code: pick(source, ["company_code", "BUKRS", "COMPANY_CODE", "COMP_CODE", "bukrs"]),
    company_name: pick(source, ["company_name", "COMP_NAME", "comp_name", "companyName"]),
    legal_name: pick(source, ["legal_name", "NAME1", "VEND_NAME", "LEGAL_NAME", "VENDOR_NAME", "name1"]),
    trade_name: pick(source, ["trade_name", "NAME2", "TRADE_NAME", "name2"]),
    pan: pick(source, ["pan", "PAN", "STCD3", "PAN_NUMBER", "j_1ipanno"]),
    gstin: pick(source, ["gstin", "GSTIN", "STCD1", "GST_NUMBER", "taxnumxl", "stcd1"]),
    email: pick(source, ["email", "SMTP_ADDR", "EMAIL", "EMAIL_ADDRESS", "smtp_addr"]),
    account_number: pick(source, ["account_number", "BANKN", "ACCOUNT_NUMBER", "bank_acct"]),
    ifsc_code: pick(source, ["ifsc_code", "IFSC", "BANKL", "IFSC_CODE", "bank_key"]),
    msme_number: pick(source, ["msme_number", "MSME_NUMBER", "UDYAM_NUMBER", "idnum2"]) || (/^UDYAM[-\s]/i.test(String(source.msme || "")) ? String(source.msme).trim() : null),
    msme_category: pick(source, ["msme_category", "msme"]),
    account_holder_name: pick(source, ["account_holder_name", "accountholder", "bankaccountname"]),
    phone: pick(source, ["phone", "mob_number", "tel_number"]),
    address: ["street", "str_suppl1", "str_suppl2", "str_suppl3"].map(key => pick(source, [key])).filter(Boolean).join(", ") || pick(source, ["address"]),
    city: pick(source, ["city"]),
    postal_code: pick(source, ["postal_code", "postl_cod1"]),
    region: pick(source, ["region"]),
    country: pick(source, ["country"]),
    material_group: (source.CLASSIFY?.MAT_GRP_VENDOR || []).map((item: any) => item.MATV).filter(Boolean).join(", ") || pick(source, ["material_group"]),
    vendor_category: (source.CLASSIFY?.CAT_VENDOR || []).map((item: any) => item.CATV).filter(Boolean).join(", ") || pick(source, ["vendor_category"]),
    location: (source.CLASSIFY?.LOCATION_VENDOR || []).map((item: any) => item.LOCV).filter(Boolean).join(", ") || pick(source, ["location"]),
    raw: input,
  };
}

function findRecords(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  for (const key of ["items", "data", "results", "vendors", "VENDORS", "ET_VENDOR", "ET_DATA", "sapResponse"]) {
    const rows = findRecords(value[key]);
    if (rows.length) return rows;
  }
  return [value];
}

function normalizeMiddlewareBase(raw: string): string {
  const source = (Deno.env.get("SAP_MIDDLEWARE_URL_OVERRIDE") || raw || "").trim();
  return source.replace(/\s+/g, "").replace(/\/$/, "")
    .replace(/\/sap\/proxy$/i, "").replace(/\/api\/sap\/proxy$/i, "").replace(/\/health$/i, "");
}

export async function callSapEndpoint(config: any, credentials: any, path: string, method: string, payload: Record<string, unknown> | null): Promise<any> {
  const target = `${String(config.base_url || "").replace(/\/$/, "")}${path}`;
  if (!target) throw new Error("SAP vendor-master URL is not configured.");
  const headers: Record<string, string> = { Accept: "application/json", "Content-Type": "application/json" };
  if (config.auth_type === "Basic" && credentials?.username) {
    headers.Authorization = `Basic ${btoa(`${credentials.username}:${credentials.password_encrypted ?? ""}`)}`;
  } else if (config.auth_type === "Bearer" && credentials?.password_encrypted) {
    headers.Authorization = `Bearer ${credentials.password_encrypted}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(config.timeout_ms || 30000, 30000));
  try {
    if (String(config.connection_mode || "direct").toLowerCase() === "proxy") {
      const base = normalizeMiddlewareBase(config.middleware_url || "");
      if (!base || !config.proxy_secret) throw new Error("SAP middleware URL or Proxy Secret is not configured.");
      let lastError = "";
      for (const proxyPath of ["/sap/proxy", "/api/sap/proxy"]) {
        const response = await fetch(`${base}${proxyPath}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-middleware-key": config.proxy_secret },
          body: JSON.stringify({ url: target, method, headers: { Accept: "application/json" }, body: payload, useBasicAuth: true }),
          signal: controller.signal,
        });
        const text = await response.text();
        if ((response.status === 404 || /^\s*<(!doctype|html)/i.test(text)) && proxyPath === "/sap/proxy") continue;
        if (!response.ok) throw new Error(`SAP middleware returned HTTP ${response.status}: ${text.slice(0, 300)}`);
        const wrapper = JSON.parse(text);
        if (wrapper.ok === false) throw new Error(wrapper.error || "SAP middleware rejected the request.");
        if (wrapper.sapStatus >= 400) throw new Error(`SAP returned HTTP ${wrapper.sapStatus}.`);
        lastError = "";
        return typeof wrapper.sapResponse === "string" ? JSON.parse(wrapper.sapResponse) : wrapper.sapResponse;
      }
      throw new Error(lastError || "SAP middleware route is unavailable.");
    }
    const url = method === "GET" && payload ? `${target}${target.includes("?") ? "&" : "?"}${new URLSearchParams(payload as Record<string, string>)}` : target;
    const response = await fetch(url, { method, headers, body: method === "GET" ? undefined : JSON.stringify(payload ?? {}), signal: controller.signal });
    const text = await response.text();
    if (!response.ok) throw new Error(`SAP returned HTTP ${response.status}: ${text.slice(0, 300)}`);
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function existingVendorConfig(admin: any): Promise<any> {
  const { data: config, error } = await admin.from("sap_api_configs")
    .select("*").eq("name", "Existing Vendor Details").eq("is_active", true).maybeSingle();
  if (error) throw new Error(`SAP configuration lookup failed: ${error.message}`);
  if (!config || String(config.connection_mode || "direct").toLowerCase() !== "proxy") return config;

  const missingUrl = !String(config.middleware_url || "").trim();
  const missingSecret = !String(config.proxy_secret || "").trim();
  if (!missingUrl && !missingSecret) return config;

  const { data: fallbacks, error: fallbackError } = await admin.from("sap_api_configs")
    .select("id,middleware_url,proxy_secret,updated_at")
    .eq("is_active", true).eq("connection_mode", "proxy").neq("id", config.id)
    .not("middleware_url", "is", null).not("proxy_secret", "is", null)
    .order("updated_at", { ascending: false }).limit(5);
  if (fallbackError) throw new Error(`SAP middleware fallback lookup failed: ${fallbackError.message}`);
  const fallback = (fallbacks ?? []).find((item: any) => String(item.middleware_url || "").trim() && String(item.proxy_secret || "").trim());
  if (!fallback) return config;
  return {
    ...config,
    middleware_url: missingUrl ? fallback.middleware_url : config.middleware_url,
    proxy_secret: missingSecret ? fallback.proxy_secret : config.proxy_secret,
  };
}

async function requestExistingVendorRecords(admin: any, code: string, mode: ExistingVendorLookupMode, suppliedConfig?: any): Promise<Record<string, any>[]> {
  const config = suppliedConfig ?? await existingVendorConfig(admin);
  if (!config) throw new Error("SAP Existing Vendor Details is not configured.");
  const { data: credentials, error: credentialError } = await admin.from("sap_api_credentials").select("*").eq("config_id", config.id).maybeSingle();
  if (credentialError) throw new Error(`SAP credential lookup failed: ${credentialError.message}`);
  const path = config.list_endpoint || config.endpoint_path;
  const method = String(config.http_method || "POST").toUpperCase();
  const response = await callSapEndpoint(config, credentials, path, method, existingVendorRequestPayload(code, mode));
  const records = findRecords(response);
  if (!records.length) throw new Error(`SAP returned no ${mode} record for vendor code ${code}.`);
  return records.map((record) => normalizeSapVendorRecord(record, code));
}

export async function lookupSapVendorSummary(admin: any, sapVendorCode: string): Promise<{ records: Record<string, any>[] }> {
  const code = sapVendorCode.trim();
  return { records: await requestExistingVendorRecords(admin, code, "summary") };
}

export async function cacheSapVendorMaster(admin: any, tenantId: string, sapVendorCode: string, record: Record<string, any>): Promise<void> {
  const row = {
    tenant_id: tenantId,
    sap_vendor_code: sapVendorCode.trim(),
    bp_number: record.bp_number,
    vendor_name: record.vendor_name,
    company_code: record.company_code,
    gstin: record.gstin,
    pan: record.pan,
    email: record.email,
    master_data: record.raw,
    source: "sap",
    last_synced_at: new Date().toISOString(),
  };
  const { error } = await admin.from("sap_vendor_master_cache").upsert(row, { onConflict: "tenant_id,sap_vendor_code" });
  if (error) throw new Error(`Could not cache SAP vendor master: ${error.message}`);
}

export function selectSapVendorRecord(records: Record<string, any>[], companyCode?: string | null): Record<string, any> {
  if (companyCode) {
    const matches = records.filter((record) => String(record.company_code || "") === String(companyCode));
    if (matches.length) return matches[0];
    throw new Error(`SAP returned no vendor record for company code ${companyCode}.`);
  }
  if (records.length === 1) return records[0];
  throw new Error("SAP returned multiple company records. Select a company and retry Lookup.");
}

export async function lookupSapVendorMaster(
  admin: any,
  tenantId: string,
  sapVendorCode: string,
  refresh = false,
  mode: ExistingVendorLookupMode = "detail",
): Promise<{ record: Record<string, any>; cached: boolean; warning?: string }> {
  const code = sapVendorCode.trim();
  const { data: cached, error: cacheError } = await admin.from("sap_vendor_master_cache")
    .select("*").eq("tenant_id", tenantId).eq("sap_vendor_code", code).maybeSingle();
  if (cacheError) throw new Error(`SAP vendor cache lookup failed: ${cacheError.message}`);
  const { data: tenant, error: tenantError } = await admin.from("tenants").select("id,code").eq("id", tenantId).maybeSingle();
  if (tenantError || !tenant) throw new Error("The selected portal company could not be found.");
  const cachedRecord = cached ? normalizeSapVendorRecord(cached) : null;
  const cacheMatchesCompany = cachedRecord && String(cachedRecord.company_code || "") === String(tenant.code || "");
  if (cacheMatchesCompany && !refresh) return { record: cachedRecord, cached: true };

  const config = await existingVendorConfig(admin);
  if (!config) {
    if (cacheMatchesCompany) return { record: cachedRecord, cached: true, warning: "Showing cached SAP data; the Existing Vendor Details refresh operation is not configured." };
    throw new Error("SAP Existing Vendor Details is not configured and no cached record exists for this vendor code and company.");
  }
  const records = await requestExistingVendorRecords(admin, code, mode, config);
  const normalized = selectSapVendorRecord(records, tenant.code);
  await cacheSapVendorMaster(admin, tenantId, code, normalized);
  return { record: normalized, cached: false };
}
