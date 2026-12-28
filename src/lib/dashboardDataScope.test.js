import { expect, test } from 'bun:test';
import { dashboardReadFilters } from './dashboardDataScope';
import { readFileSync } from 'node:fs';

const operational = { tenantIds: ['company-a'], vendorIds: ['routed-vendor'] };
test('all companies removes Dashboard company and routed filters', () => {
  expect(dashboardReadFilters('all_companies_read_only', [], operational)).toEqual({ tenantIds: null, vendorIds: null });
});
test('assigned companies shows only assigned company data', () => {
  expect(dashboardReadFilters('assigned_companies', ['company-b'], operational)).toEqual({ tenantIds: ['company-b'], vendorIds: null });
});
test('assigned scope without assignments shows no vendors', () => {
  expect(dashboardReadFilters('assigned_companies', [], operational)).toEqual({ tenantIds: [], vendorIds: null });
});
test('no server-confirmed reader scope preserves operational filters', () => {
  expect(dashboardReadFilters(null, [], operational)).toEqual(operational);
});

const sql = readFileSync(new URL('../../drizzle/migrations/0012_custom_role_dashboard_data_scope.sql', import.meta.url), 'utf8');
const filesSql = readFileSync(new URL('../../drizzle/migrations/0013_dashboard_reader_private_file_access.sql', import.meta.url), 'utf8');
test('reader permission requires the caller and an active role with Dashboard enabled', () => {
  expect(sql).toContain('_user_id = (select auth.uid())');
  expect(sql).toContain("p.screen_key='dashboard' AND p.can_access");
  expect(sql).toContain('WHERE u.user_id=_user_id AND r.is_active HAVING count(*)>0');
  expect(sql).toContain('FROM PUBLIC, anon');
});
test('all-company access is explicit and defaults to assigned companies', () => {
  expect(sql).toContain("DEFAULT 'assigned_companies'");
  expect(sql).toContain("bool_or(r.data_scope='all_companies_read_only')");
  expect(sql).toContain('v.tenant_id IN (SELECT tenant_id FROM public.user_tenants WHERE user_id=_user_id)');
});
test('operational roles do not acquire reader scope or lose their current write access', () => {
  expect(sql).toContain("role IN ('admin','sharvi_admin','customer_admin','purchase','finance')");
  for (const name of ['buyer', 'scm co', 'scm head', 'finance 1', 'finance 2', 'finance approval', 'ceo office', 'sap team']) {
    expect(sql).toContain(`'${name}'`);
  }
  expect(sql).not.toContain('CREATE OR REPLACE FUNCTION public.user_can_see_vendor');
  expect(sql).not.toMatch(/ALTER POLICY .*FOR ALL/);
});
for (const command of ['INSERT', 'UPDATE', 'DELETE']) {
  test(`read-only users are blocked from ${command.toLowerCase()} despite legacy permissive policies`, () => {
    expect(sql).toContain(`AS RESTRICTIVE FOR ${command} TO authenticated`);
    expect(sql).toContain('public.dashboard_reader_scope((select auth.uid()))) IS NULL');
  });
}
test('private file reads require visible metadata and writes remain restricted', () => {
  expect(filesSql).toContain('d.file_path=storage.objects.name');
  expect(filesSql).toContain('public.dashboard_can_read_vendor((select auth.uid()),d.vendor_id)');
  expect(sql).toContain('AS RESTRICTIVE FOR SELECT TO authenticated');
  expect(sql).toContain("bucket_id <> 'vendor-documents'");
  expect(sql).not.toContain('UPDATE storage.buckets');
});