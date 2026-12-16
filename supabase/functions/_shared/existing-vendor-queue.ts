type TextProfile = { id: string; full_name?: string | null; email?: string | null };

function text(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const cleaned = String(value).trim();
  return cleaned || null;
}

function firstPath(source: any, paths: string[][]): string | null {
  for (const path of paths) {
    let value = source;
    for (const key of path) value = value?.[key];
    const result = text(value);
    if (result) return result;
  }
  return null;
}

export function existingQueueDisplay(record: any, companyName?: string | null, profile?: TextProfile | null) {
  const submitted = record?.vendor_submitted_data || {};
  const gstin = firstPath(submitted, [["statutory", "gstin"], ["gstin"], ["gst", "gstin"]])
    || firstPath(record?.current_sap_snapshot, [["gstin"], ["GSTIN"], ["gst", "gstin"]])
    || firstPath(record?.sap_master_snapshot, [["gstin"], ["GSTIN"], ["gst", "gstin"]]);
  const city = firstPath(submitted, [
    ["organization", "registeredCity"], ["registered_city"], ["registeredCity"],
    ["international", "company", "city"],
  ]);
  const state = firstPath(submitted, [
    ["organization", "registeredState"], ["registered_state"], ["registeredState"], ["state"],
    ["international", "company", "region"], ["international", "company", "country"],
  ]);
  return {
    buyer_company: text(companyName),
    invited_by_name: text(profile?.full_name) || text(profile?.email),
    invited_by_email: text(profile?.email),
    gstin,
    location: [city, state].filter(Boolean).join(", ") || null,
  };
}

function profileName(profile: TextProfile | undefined): string | null {
  return text(profile?.full_name) || text(profile?.email);
}

export function mergeExistingComments(approvals: any[], events: any[], profiles: TextProfile[]) {
  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const rows: any[] = [];
  const approvalKeys = new Set<string>();

  for (const approval of approvals || []) {
    const comments = text(approval.comments);
    if (!comments) continue;
    const key = `${approval.stage || ""}|${approval.acted_by || ""}|${comments}`;
    approvalKeys.add(key);
    rows.push({
      id: `approval-${approval.id}`,
      stage: approval.stage || null,
      level_number: approval.level_number ?? null,
      action: approval.status || "approved",
      comments,
      acted_at: approval.acted_at || approval.created_at || null,
      acted_by_name: profileName(profileMap.get(approval.acted_by)),
    });
  }

  for (const event of events || []) {
    const comments = text(event.comments);
    if (!comments) continue;
    const key = `${event.stage || ""}|${event.acted_by || ""}|${comments}`;
    if (["approved", "approval_rejected"].includes(event.action) && approvalKeys.has(key)) continue;
    rows.push({
      id: `event-${event.id}`,
      stage: event.stage || (event.action === "submitted" ? "SUBMISSION" : "RECONCILIATION"),
      level_number: null,
      action: event.action,
      comments,
      acted_at: event.created_at || null,
      acted_by_name: profileName(profileMap.get(event.acted_by)),
    });
  }

  return rows.sort((a, b) => {
    const aTime = a.acted_at ? Date.parse(a.acted_at) : 0;
    const bTime = b.acted_at ? Date.parse(b.acted_at) : 0;
    return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
  });
}
