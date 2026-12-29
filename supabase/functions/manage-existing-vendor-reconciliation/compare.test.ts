import { beforeEach, expect, mock, test } from 'bun:test';

let handler: (req: Request) => Promise<Response>;
let record: any;
let fresh: any;
let denied = false;
let lookupError = false;
let cached = false;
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
  writes.length = 0; calls.length = 0; denied = false; lookupError = false; cached = false;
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