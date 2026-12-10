/** A real invitation always wins over a legacy creator fallback. */
export function resolveApprovalBuyer(vendor: { user_id?: string | null }, invitation?: { created_by?: string | null } | null): string | null {
  return invitation ? invitation.created_by ?? null : vendor.user_id ?? null;
}
export function flowMatchesCompany(flow: { tenant_id?: string | null }, tenantId: string | null): boolean {
  return !flow.tenant_id || flow.tenant_id === tenantId;
}

/** Same rule as the dashboard: a single buyer flow governs all companies; otherwise exact company, then a sole generic flow. */
export function selectBuyerFlow<T extends { tenant_id?: string | null }>(flows: T[], tenantId: string | null | undefined): T | undefined {
  if (flows.length === 1) return flows[0];
  const exact = flows.filter(f => f.tenant_id === tenantId);
  if (exact.length === 1) return exact[0];
  const generic = flows.filter(f => !f.tenant_id);
  return exact.length === 0 && generic.length === 1 ? generic[0] : undefined;
}
