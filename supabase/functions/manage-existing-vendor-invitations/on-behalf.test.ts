import { expect, mock, test } from 'bun:test';
let handler: (req: Request) => Promise<Response>;
let sent = 0;
const inserts: Record<string, any> = {};
const admin = { from: (table: string) => {
 const q: any = { select: () => q, eq: () => q, not: () => q, limit: async () => ({ data: [], error: null }), insert: (row: any) => { inserts[table] = row; return q; }, single: async () => ({ data: { id: table === 'vendor_invitations' ? 'invite' : 'record', ...inserts[table] }, error: null }), maybeSingle: async () => ({ data: { name: 'Company' }, error: null }), update: () => q, then: (r: any) => r({ error: null }) }; return q;
} };
mock.module('../_shared/auth.ts', () => ({ requireAuthenticatedUser: async () => ({ ok: true, userId: 'buyer', email: 'buyer@example.test' }), authErrorResponse: () => new Response('', { status: 401 }) }));
mock.module('../_shared/invoke-function.ts', () => ({ invokeFunctionJson: async () => { sent++; return { ok: true }; } }));
mock.module('../_shared/existing-vendor.ts', () => ({ corsHeaders: {}, json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }), adminClient: () => admin, existingCallerClient: () => admin, requireScreen: async () => {}, requireExistingBuyerCompany: async () => {}, lookupSapVendorMaster: async () => ({ record: { vendor_name: 'Test Existing Vendor' } }), addExistingVendorEvent: async () => {} }));
(globalThis as any).Deno = { serve: (h: any) => { handler = h; } };
await import('./index.ts');
const invoke = (action: string) => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ action, tenantId: 'company', email: 'vendor@example.test', sapVendorCode: 'TEST-CODE', approvalMode: 'direct_reconciliation', expiryDays: 60, frontendUrl: 'https://example.test' }) }));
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
