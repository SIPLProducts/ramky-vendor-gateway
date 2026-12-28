export type DashboardDataScope = 'assigned_companies' | 'all_companies_read_only' | null;

/** Only a server-confirmed scope replaces Dashboard filters; operational scope stays unchanged. */
export function dashboardReadFilters(
  scope: DashboardDataScope,
  assignedTenantIds: string[],
  current: { tenantIds: string[] | null; vendorIds: string[] | null },
) {
  if (scope === 'all_companies_read_only') return { tenantIds: null, vendorIds: null };
  if (scope === 'assigned_companies') return { tenantIds: assignedTenantIds, vendorIds: null };
  return current;
}