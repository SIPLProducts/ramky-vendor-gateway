import { expect, mock, test } from 'bun:test';
// Exercise retained workflows with the temporary pause explicitly lifted in this isolated test.
mock.module('../_shared/existing-vendor-availability.ts', () => ({ existingVendorPauseResponse: () => null }));

let handler: (req: Request) => Promise<Response>;
let sent = 0;
let privileged = true;
let belongsToCompany = true;
const inserts: Record<string, any> = {};
const cachedRows: any[] = [];
const companies = [
  { id: 'company', name: 'Royaume Estates Pvt Ltd', code: '4001' },
  { id: 'company-2', name: 'Second Company', code: '4002' },
];
let lookupRows = [
  { sap_vendor_code: '4027159', vendor_name: 'TEST BROK', company_code: '4001', company_name: 'Royaume Estates Pvt Ltd', raw: {} },
];

const admin = {
  rpc: async (name: string) => ({
    data: name === 'is_admin_like' ? privileged : name === 'user_belongs_to_tenant' ? belongsToCompany : true,
    error: null,
  }),
  from: (table: string) => {
    const q: any = {
      select: () => q,
      eq: () => q,
      not: () => q,
      in: () => q,
      limit: async () => ({ data: [], error: null }),
      insert: (row: any) => { inserts[table] = row; return q; },
      upsert: async (row: any) => { cachedRows.push(row); return { error: null }; },
      single: async () => ({ data: { id: table === 'vendor_invitations' ? 'invite' : 'record', ...inserts[table] }, error: null }),
      maybeSingle: async () => ({ data: { name: 'Company' }, error: null }),
      update: () => q,
      then: (resolve: any) => resolve(table === 'tenants' ? { data: companies, error: null } : { error: null }),
    };
    return q;
  },
};

mock.module('../_shared/auth.ts', () => ({
  requireAuthenticatedUser: async () => ({ ok: true, userId: 'buyer', email: 'buyer@example.test' }),
  authErrorResponse: () => new Response('', { status: 401 }),
}));
mock.module('../_shared/invoke-function.ts', () => ({ invokeFunctionJson: async () => { sent++; return { ok: true }; } }));
mock.module('../_shared/existing-vendor.ts', () => ({
  corsHeaders: {},
  json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }),
  adminClient: () => admin,
  existingCallerClient: () => admin,
  requireScreen: async () => {},
  hasScreen: async () => true,
  requireExistingBuyerCompany: async () => {},
  lookupSapVendorMaster: async () => ({ record: { vendor_name: 'Test Existing Vendor' } }),
  lookupSapVendorSummary: async () => ({ records: lookupRows }),
  cacheSapVendorMaster: async (_admin: any, tenantId: string, code: string, record: any) => { cachedRows.push({ tenant_id: tenantId, sap_vendor_code: code, ...record }); },
  addExistingVendorEvent: async () => {},
}));

(globalThis as any).Deno = { serve: (h: any) => { handler = h; } };
await import('./index.ts');

const request = (body: Record<string, any>) => handler(new Request('https://example.test', {
  method: 'POST',
  body: JSON.stringify({
    tenantId: 'company',
    email: 'vendor@example.test',
    sapVendorCode: '4027159',
    approvalMode: 'direct_reconciliation',
    expiryDays: 60,
    frontendUrl: 'https://example.test',
    ...body,
  }),
}));
const invoke = (action: string) => request({ action });

test('Create Vendor creates separate existing-vendor draft without sending email or assigning vendor identity', async () => {
  const response = await invoke('create_on_behalf');
  expect(response.status).toBe(200);
  expect(sent).toBe(0);
  expect(inserts.vendor_invitations.created_on_behalf).toBe(true);
  expect(inserts.vendor_invitations.onboarding_type).toBe('existing_vendor');
  expect(inserts.existing_vendor_revalidations.status).toBe('draft');
  expect(inserts.existing_vendor_revalidations.buyer_user_id).toBe('buyer');
  expect(inserts.existing_vendor_revalidations.vendor_user_id).toBeUndefined();
  expect(inserts.vendors).toBeUndefined();
});

test('ordinary Existing Vendor Invitation still sends email and starts invited', async () => {
  const response = await invoke('create');
  expect(response.status).toBe(200);
  expect(sent).toBe(1);
  expect(inserts.vendor_invitations.created_on_behalf).toBe(false);
  expect(inserts.existing_vendor_revalidations.status).toBe('invited');
});

test('Lookup works without Company and returns the mapped SAP vendor and accessible company', async () => {
  const response = await request({ action: 'lookup', tenantId: '' });
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.record.sap_vendor_code).toBe('4027159');
  expect(body.record.vendor_name).toBe('TEST BROK');
  expect(body.record.company_name).toBe('Royaume Estates Pvt Ltd');
  expect(body.company).toEqual(companies[0]);
});

test('Lookup uses the selected company when SAP returns multiple accessible rows', async () => {
  lookupRows = [lookupRows[0], { ...lookupRows[0], company_code: '4002', company_name: 'Second Company' }];
  const response = await request({ action: 'lookup', tenantId: 'company-2' });
  expect(response.status).toBe(200);
  expect((await response.json()).company.id).toBe('company-2');
  const ambiguous = await request({ action: 'lookup', tenantId: '' });
  expect(ambiguous.status).toBe(409);
  lookupRows = [lookupRows[0]];
});

test('Lookup does not expose a vendor through a company the caller cannot access', async () => {
  privileged = false;
  belongsToCompany = false;
  const response = await request({ action: 'lookup', tenantId: '' });
  expect(response.status).toBe(403);
  expect((await response.json()).error).toContain('not linked to a company available');
  privileged = true;
  belongsToCompany = true;
});
