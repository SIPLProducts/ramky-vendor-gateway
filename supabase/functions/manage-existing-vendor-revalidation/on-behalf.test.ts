import { expect, mock, test } from 'bun:test';
// Exercise retained workflows with the temporary pause explicitly lifted in this isolated test.
mock.module('../_shared/existing-vendor-availability.ts', () => ({ existingVendorPauseResponse: () => null }));
let handler: (req: Request) => Promise<Response>;
let status = 'draft';
let stage: string | null = 'FINANCE_2';
let approvalMode = 'standard_approval';
const updates: Record<string, any> = {};
const admin = { from: (table: string) => {
 const q: any = { select: () => q, eq: () => q, in: () => q, update: (row: any) => { updates[table] = row; return q; }, single: async () => ({ data: updates[table], error: null }), then: (r: any) => r({ count: 3, data: table === 'existing_vendor_documents' ? ['pan','gst','bank'].map(document_type => ({ document_type })) : [], error: null }) }; return q;
} };
mock.module('../_shared/auth.ts', () => ({ requireAuthenticatedUser: async () => ({ ok: true, userId: 'buyer' }), authErrorResponse: () => new Response('', { status: 401 }) }));
const resolve = async () => ({ invitation: { id: 'invite', created_on_behalf: true, created_by: 'buyer' }, revalidation: { id: 'record', status, approval_mode: approvalMode } });
mock.module('../_shared/existing-vendor.ts', () => ({ corsHeaders: {}, json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }), adminClient: () => admin, existingCallerClient: () => admin, revalidationForBuyer: resolve, revalidationForVendorToken: resolve, seedExistingVendorApproval: async () => ({ firstStage: stage }), addExistingVendorEvent: async () => {} }));
(globalThis as any).Deno = { serve: (h: any) => { handler = h; } };
await import('./index.ts');
const invoke = (action: string, extra = {}) => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ action, onBehalfOf: '11111111-1111-4111-8111-111111111111', ...extra }) }));
const ready = { data: { declarationAccepted: true, isMsmeRegistered: false }, kycResults: { pan: { verified: true }, gst: { verified: true }, bank: { verified: true } } };
test('saving on behalf records buyer actor without replacing vendor identity', async () => {
 expect((await invoke('save')).status).toBe(200);
 expect(updates.existing_vendor_revalidations.updated_by).toBe('buyer');
 expect(updates.existing_vendor_revalidations.vendor_user_id).toBeUndefined();
 expect(updates.vendor_invitations.user_id).toBeUndefined();
});
test('on-behalf submission still requires KYC verification', async () => {
 expect((await invoke('submit', { ...ready, kycResults: {} })).status).toBe(409);
});
test('on-behalf submission still requires declaration', async () => {
 expect((await invoke('submit', { ...ready, data: { isMsmeRegistered: false } })).status).toBe(409);
});
test('submitted on-behalf record is locked', async () => {
 status = 'in_approval';
 expect((await invoke('save')).status).toBe(409);
 status = 'draft';
});
test('submission preserves vendor identity and continues pending Finance', async () => {
 expect((await invoke('submit', ready)).status).toBe(200);
 expect(updates.existing_vendor_revalidations.status).toBe('in_approval');
 expect(updates.existing_vendor_revalidations.current_stage).toBe('FINANCE_2');
 expect(updates.existing_vendor_revalidations.vendor_user_id).toBeUndefined();
 expect(updates.vendor_invitations.user_id).toBeUndefined();
});
test('all completed stages go to reconciliation', async () => {
 stage = null;
 expect((await invoke('submit', ready)).status).toBe(200);
 expect(updates.existing_vendor_revalidations.status).toBe('reconciliation_pending');
});

test('direct reconciliation does not create approval queue', async () => {
 approvalMode = 'direct_reconciliation'; stage = 'FINANCE_2';
 expect((await invoke('submit', ready)).status).toBe(200);
 expect(updates.existing_vendor_revalidations.status).toBe('reconciliation_pending');
 expect(updates.existing_vendor_revalidations.current_stage).toBeNull();
});

test('retired clarification status does not reopen submitted vendor editing', async () => {
 status = 'clarification_pending';
 expect((await invoke('save')).status).toBe(409);
 expect((await invoke('submit', ready)).status).toBe(409);
 status = 'draft';
});
