/** A real invitation always wins over a legacy creator fallback. */
export function resolveApprovalBuyer(vendor: { user_id?: string | null }, invitation?: { created_by?: string | null } | null): string | null {
  return invitation ? invitation.created_by ?? null : vendor.user_id ?? null;
}
export function flowMatchesCompany(flow: { tenant_id?: string | null }, tenantId: string | null): boolean {
  return !flow.tenant_id || flow.tenant_id === tenantId;
}
