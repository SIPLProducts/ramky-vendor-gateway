import { existingVendorPauseResponse } from "../_shared/existing-vendor-availability.ts";
import { corsHeaders, json, adminClient, invitationForToken, addExistingVendorEvent } from "../_shared/existing-vendor.ts";

const randomPassword = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}Aa1!`;
};

async function findUserByEmail(admin: any, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const users = data?.users || [];
    const found = users.find((u: any) => String(u.email || "").toLowerCase() === email.toLowerCase());
    if (found) return found.id;
    if (users.length < 200) return null;
  }
  return null;
}

async function ensureVendorAccount(admin: any, userId: string, email: string): Promise<void> {
  const { data: profile } = await admin.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (!profile) {
    const { error } = await admin.from("profiles").insert({ id: userId, email, status: "active" });
    if (error) throw new Error(error.message);
  }
  const { data: role } = await admin.from("user_roles").select("id").eq("user_id", userId).eq("role", "vendor").maybeSingle();
  if (!role) {
    const { error } = await admin.from("user_roles").insert({ user_id: userId, role: "vendor" });
    if (error) throw new Error(error.message);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const paused = existingVendorPauseResponse(corsHeaders);
  if (paused) return paused;
  if (req.method !== "POST") return json({ status: "error", code: "method_not_allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || "");
    if (!token) return json({ status: "invalid", code: "missing_token", message: "Missing token" }, 400);
    const admin = adminClient();
    const invite = await invitationForToken(admin, token);
    const email = String(invite.email).toLowerCase();
    const redirect = `/revalidate-vendor?token=${encodeURIComponent(token)}`;
    let caller: any = null;
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (jwt) {
      try { caller = (await admin.auth.getUser(jwt)).data?.user || null; } catch { /* clean claim below */ }
    }
    let userId = caller?.id as string | undefined;
    if (caller && String(caller.email || "").toLowerCase() !== email) return json({ status: "denied", code: "email_mismatch", message: "This invitation belongs to a different email address" }, 403);
    if (!userId) userId = await findUserByEmail(admin, email) || undefined;
    if (!userId) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: randomPassword(),
        email_confirm: true,
        user_metadata: { invited_via: "existing_vendor_revalidation", invitation_id: invite.id },
      });
      if (error) throw new Error(error.message);
      userId = data.user?.id;
    }
    if (!userId) throw new Error("Unable to prepare the invited vendor account.");
    await ensureVendorAccount(admin, userId, email);
    await admin.from("vendor_invitations").update({ user_id: userId, used_at: invite.used_at || new Date().toISOString() }).eq("id", invite.id);
    const { data: revalidation } = await admin.from("existing_vendor_revalidations").select("id,status").eq("invitation_id", invite.id).single();
    await admin.from("existing_vendor_revalidations").update({
      vendor_user_id: userId,
      status: revalidation.status === "invited" ? "draft" : revalidation.status,
      updated_by: userId,
    }).eq("id", revalidation.id);
    await addExistingVendorEvent(admin, revalidation.id, "invitation_opened", userId, { details: { onboarding_type: "existing_vendor" } });

    if (caller) return json({ status: "verified", redirect, revalidation_id: revalidation.id });
    const origin = String(body.redirectOrigin || "").replace(/\/+$/, "");
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: origin ? { redirectTo: `${origin}${redirect}` } : undefined,
    });
    if (linkError || !linkData?.properties) return json({ status: "error", code: "generate_link_failed", message: linkError?.message || "Could not prepare secure sign-in." }, 500);
    const props = linkData.properties as Record<string, unknown>;
    let tokenHash = typeof props.hashed_token === "string" ? props.hashed_token : null;
    let otpType = typeof props.verification_type === "string" ? props.verification_type : null;
    if (!tokenHash && props.action_link) {
      const action = new URL(String(props.action_link));
      tokenHash = action.searchParams.get("token_hash") || action.searchParams.get("token");
      otpType = otpType || action.searchParams.get("type");
    }
    if (!tokenHash) return json({ status: "error", code: "token_hash_missing", message: "Could not extract secure sign-in token." }, 500);
    return json({ status: "signin_ready", token_hash: tokenHash, otp_type: otpType || "magiclink", redirect, revalidation_id: revalidation.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not open the invitation.";
    const expired = /expired/i.test(message);
    return json({ status: expired ? "expired" : "error", code: expired ? "expired" : "claim_failed", message }, expired ? 410 : 400);
  }
});
