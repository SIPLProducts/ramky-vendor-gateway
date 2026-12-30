import { beforeEach, expect, mock, test } from 'bun:test';

let handler: (req: Request) => Promise<Response>;
let record: any;
let fresh: any;
let denied = false;
let lookupError = false;
let cached = false;
let rpcError = false; const rpcCalls: any[] = [];
const writes: any[] = [];
const calls: any[] = [];
const admin = {
  from: (table: string) => {
    let patch: any;
    const q: any = {
      select: () => q, eq: () => q, order: () => q, limit: () => q,
      update: (value: any) => { patch = value; writes.push({ table, value }); return q; },
      maybeSingle: async () => ({ data: record, error: null }),
      single: async () => ({ data: { ...record, ...patch }, error: null }),
      then: (resolve: any) => resolve({ data: [], error: null }),
    };
    return q;
  },
};
mock.module('../_shared/existing-vendor-availability.ts', () => ({ existingVendorPauseResponse: () => null }));
mock.module('../_shared/auth.ts', () => ({
  requireAuthenticatedUser: async () => ({ ok: true, userId: 'reviewer' }),
  authErrorResponse: () => new Response('', { status: 401 }),
}));
mock.module('../_shared/existing-vendor.ts', () => ({
  corsHeaders: {}, json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }),
  adminClient: () => admin,
  existingCallerClient: () => ({ ...admin, rpc: async (name: string, args: any) => { rpcCalls.push({ name, args }); return { data: ["acknowledge_existing_vendor", "acknowledge_existing_vendor_field"].includes(name) ? { success: true } : !denied, error: rpcError ? { message: "Vendor data changed" } : null }; } }),
  requireScreen: async () => { if (denied) throw new Error('Access denied'); },
  hasScreen: async () => !denied,
  lookupSapVendorMaster: async (...args: any[]) => {
    calls.push(args.slice(1));
    if (lookupError) throw new Error('SAP unavailable');
    return { record: fresh, cached };
  },
  addExistingVendorEvent: async () => {},
}));
(globalThis as any).Deno = { serve: (value: any) => { handler = value; } };
await import('./index.ts');
beforeEach(() => {
  writes.length = 0; calls.length = 0; rpcCalls.length = 0; rpcError = false; denied = false; lookupError = false; cached = false;
  record = { id: 'record', tenant_id: 'company', sap_vendor_code: '1017580', status: 'under_review', current_sap_snapshot: { pan: 'AAUFN8390A' }, reconciliation_decisions: { pan: { decision: 'retain_sap', status: 'confirmed' } } };
  fresh = { pan: 'AAUFN8390A' };
});
const invoke = (action = 'compare') => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ action, id: 'record', sapVendorCode: 'untrusted-code' }) }));
test('Compare uses the authorized record code and fresh detail mode, retaining unchanged decisions', async () => {
  const response = await invoke();
  expect(response.status).toBe(200);
  expect(calls).toEqual([['company', '1017580', true, 'detail']]);
  const result = await response.json();
  expect(result.revalidation.reconciliation_decisions).toEqual(record.reconciliation_decisions);
  expect(result.sapFetchedAt).toBeTruthy();
  expect(writes[0].value.reconciliation_decisions).toBeUndefined();
});
test('changed SAP review fields clear stale decisions with an explicit notice', async () => {
  fresh.pan = 'CHANGED';
  const result = await (await invoke()).json();
  expect(result.revalidation.reconciliation_decisions).toEqual({});
  expect(result.sapWarning).toContain('Previous decisions were cleared');
});
test('SAP failure does not change saved values or decisions', async () => {
  lookupError = true;
  expect((await invoke()).status).toBe(400);
  expect(writes).toHaveLength(0);
});
test('cached fallback is not presented as live SAP', async () => {
  cached = true;
  expect((await invoke()).status).toBe(400);
  expect(writes).toHaveLength(0);
});
test('denied caller cannot invoke SAP or update snapshots', async () => {
  denied = true;
  expect((await invoke()).status).toBe(400);
  expect(calls).toHaveLength(0);
  expect(writes).toHaveLength(0);
});
test('completed records compare without modifying history or decisions', async () => {
  record.status = 'completed'; fresh.pan = 'CHANGED';
  const result = await (await invoke()).json();
  expect(result.revalidation.current_sap_snapshot.pan).toBe('CHANGED');
  expect(result.revalidation.reconciliation_decisions).toEqual(record.reconciliation_decisions);
  expect(writes).toHaveLength(0);
});
test('ordinary View Details never makes a SAP request', async () => {
  expect((await invoke('detail')).status).toBe(200);
  expect(calls).toHaveLength(0);
  expect(writes).toHaveLength(0);
});
const acknowledge = (payload: any = {}) => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ action: 'acknowledge', id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', remark: 'Reviewed saved evidence', expectedUpdatedAt: '2026-12-29T10:00:00Z', ...payload }) }));
test('acknowledgement delegates to authenticated atomic receipt without SAP or admin writes', async () => {
  expect((await acknowledge()).status).toBe(200);
  expect(rpcCalls).toEqual([{ name: 'acknowledge_existing_vendor', args: { _id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', _remark: 'Reviewed saved evidence', _expected_updated_at: '2026-12-29T10:00:00Z' } }]);
  expect(calls).toHaveLength(0); expect(writes).toHaveLength(0);
});
test('empty remark, invalid record and invalid comparison version cannot acknowledge', async () => {
  expect((await acknowledge({ remark: ' ' })).status).toBe(400);
  expect((await acknowledge({ id: 'bad' })).status).toBe(400);
  expect((await acknowledge({ expectedUpdatedAt: 'bad' })).status).toBe(400);
  expect(rpcCalls).toHaveLength(0);
});
test('atomic acknowledgement refusal is surfaced without fallback or SAP call', async () => {
  rpcError = true; const response = await acknowledge();
  expect(response.status).toBe(400); expect((await response.json()).error).toContain('Vendor data changed');
  expect(calls).toHaveLength(0); expect(writes).toHaveLength(0);
});

const acknowledgeField = (payload: any = {}) => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ action: 'acknowledge_field', id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', field: 'pan', remark: '', expectedUpdatedAt: '2026-12-29T10:00:00Z', ...payload }) }));
test('field acknowledgement delegates to the authenticated atomic field receipt', async () => {
  expect((await acknowledgeField()).status).toBe(200);
  expect(rpcCalls).toEqual([{ name: 'acknowledge_existing_vendor_field', args: { _id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', _field: 'pan', _remark: '', _expected_updated_at: '2026-12-29T10:00:00Z' } }]);
  expect(calls).toHaveLength(0); expect(writes).toHaveLength(0);
});
test('invalid field and comparison version cannot acknowledge a field', async () => {
  expect((await acknowledgeField({ field: 'not valid!' })).status).toBe(400);
  expect((await acknowledgeField({ expectedUpdatedAt: 'bad' })).status).toBe(400);
  expect(rpcCalls).toHaveLength(0);
});

test('Compare saves SAP idnum in snapshot without changing either issued submission reference', async () => {
  record.reference_number = record.existing_vendor_ref_number = 'E00002';
  fresh.raw = {idnum:'20260717002',idnum2:'UDYAM-AP-08-0004984'};
  const result = await (await invoke()).json();
  expect(writes[0].value.current_sap_snapshot.sap_reference_number).toBe('20260717002');
  expect(writes[0].value.reference_number).toBeUndefined();
  expect(writes[0].value.existing_vendor_ref_number).toBeUndefined();
  expect(result.revalidation.existing_vendor_ref_number).toBe('E00002');
  record = result.revalidation;
  const saved = await (await invoke('detail')).json();
  expect(saved.revalidation.current_sap_snapshot.sap_reference_number).toBe('20260717002');
});
test('Compare with no SAP idnum stores no invented reference', async () => {
  fresh.raw = {idnum2:'UDYAM-AP-08-0004984'};
  const result = await (await invoke()).json();
  expect(result.revalidation.current_sap_snapshot.sap_reference_number).toBeNull();
});
test('explicit SAP refresh also preserves the detail reference', async () => {
  fresh.raw = {idnum:'20260717002'};
  const result = await (await invoke('refresh_sap')).json();
  expect(result.revalidation.current_sap_snapshot.sap_reference_number).toBe('20260717002');
});

test('retired clarification action cannot change any record or call SAP', async () => {
  expect((await invoke('clarify')).status).toBe(400);
  expect(writes).toHaveLength(0); expect(calls).toHaveLength(0);
});
