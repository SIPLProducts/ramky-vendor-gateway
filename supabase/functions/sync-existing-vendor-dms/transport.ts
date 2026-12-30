import { assessDmsResponse } from "../_shared/dms-response.ts";

const DMS_PATH_PREFIX = "C:/Users/ADMIN/OneDrive/Desktop/";
export function toDmsPath(storagePath: string): string {
  const p = storagePath || "";
  if (p.startsWith(DMS_PATH_PREFIX)) return p;
  const parts = p.split("/");
  const rest = parts.length > 1 ? parts.slice(1).join("/") : parts.join("/");
  return DMS_PATH_PREFIX + rest;
}

function parseHostRewrites(): { from: string; to: string }[] {
  return (Deno.env.get("SAP_MIDDLEWARE_HOST_REWRITES") || "")
    .split(",").map((s) => s.trim()).filter(Boolean)
    .map((pair) => { const [f, t] = pair.split("="); return { from: (f || "").trim(), to: (t || "").trim() }; })
    .filter((p) => p.from && p.to);
}
function rewriteContainerHost(u: string): string {
  if (!u) return u;
  try {
    const url = new URL(u);
    const hit = parseHostRewrites().find((r) => r.from === url.hostname);
    if (hit) {
      const from = url.hostname;
      url.hostname = hit.to;

      return url.toString().replace(/\/+$/, "");
    }
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
      const from = url.hostname;
      url.hostname = "172.17.0.1";

      return url.toString().replace(/\/+$/, "");
    }
  } catch { /* ignore */ }
  return u;
}

export function normalizeMiddlewareBase(raw: string): string {
  const override = (Deno.env.get("SAP_MIDDLEWARE_URL_OVERRIDE") || "").trim();
  const source = override || raw;
  if (!source) return "";
  let v = String(source).replace(/\s+/g, "").trim();
  v = v.replace(/\/+$/, "");
  v = v.replace(/\/sap\/bp\/create$/i, "");
  v = v.replace(/\/sap\/dms\/upload$/i, "");
  v = v.replace(/\/sap\/proxy$/i, "");
  v = v.replace(/\/health$/i, "");
  return rewriteContainerHost(v.replace(/\/+$/, ""));
}




async function probeDmsMiddlewareHealth(middlewareUrl: string): Promise<{ health: any; error?: string }> {
  const healthUrl = `${middlewareUrl}/health`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(healthUrl, { method: "GET", signal: controller.signal });
    const text = await res.text();
    let health: any = null;
    try { health = JSON.parse(text); } catch { /* non-JSON */ }
    return { health };
  } catch (e: any) {
    return { health: null, error: e?.message || "network error" };
  } finally {
    clearTimeout(timer);
  }
}


export async function uploadDmsBatch(admin: any, payload: { BP_LIFNR: string; FILE_UPLOAD: { FILE: string; FILE_PATH: string; FILE_NAME: string }[] }) {
  const { data: configs, error } = await admin.from("sap_api_configs").select("*").eq("is_active", true).order("created_at", { ascending: false });
  if (error) throw new Error("Could not read the DMS configuration.");
  const config = (configs || [])[0];
  const base = normalizeMiddlewareBase(config?.middleware_url || Deno.env.get("SAP_MIDDLEWARE_URL") || "");
  if (!base) throw new Error("DMS endpoint is not configured. No documents were sent.");
  const key = (config?.proxy_secret || Deno.env.get("SAP_MIDDLEWARE_KEY") || "").trim();
  const { health } = await probeDmsMiddlewareHealth(base);
  const advertised = typeof health?.dmsEndpoint === "string" ? health.dmsEndpoint : null;
  // Same endpoint order as the working New Vendor sender.
  const paths = [...new Set(["/sap/dms/upload", "/sap/bp/create", ...(advertised ? [advertised] : [])])];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key) headers["x-middleware-key"] = key;
  const body = JSON.stringify(payload);
  for (const path of paths) {
    // An advertised endpoint must remain on the configured middleware origin.
    const url = new URL(path.startsWith("/") ? path : `/${path}`, base + "/");
    if (url.origin !== new URL(base).origin) continue;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 600000);
    try {
      const response = await fetch(base + (path.startsWith("/") ? path : `/${path}`), { method: "POST", headers, body, signal: controller.signal });
      const text = await response.text();
      if (response.status === 404) continue;
      const confirmation = assessDmsResponse(text, response.status);
      if (!confirmation.confirmed) throw new Error(confirmation.message || "SAP did not confirm document creation. DMS remains pending.");
      return { message: confirmation.message || "SAP confirmed document creation.", rows: confirmation.rows };
    } finally { clearTimeout(timer); }
  }
  throw new Error("The configured middleware has no working DMS upload endpoint. DMS remains pending.");
}
