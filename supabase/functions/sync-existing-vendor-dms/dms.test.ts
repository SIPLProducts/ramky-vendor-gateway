import { beforeEach, expect, mock, test } from 'bun:test';

let handler: (req: Request) => Promise<Response>;
let record: any;
let documents: any[];
let dataVerified = true;
let sapResponse: any = { success: true };
let sapCalls = 0;
const writes: any[] = [];
const events: any[] = [];

const admin: any = {
  rpc: async () => ({ data: dataVerified, error: null }),
  from: (table: string) => {
    const q: any = {
      select: () => q,
      eq: () => q,
      update: (value: any) => { writes.push({ table, value }); return q; },
      maybeSingle: async () => {
        if (table === 'existing_vendor_revalidations') return { data: record, error: null };
        if (table === 'sap_api_configs') return { data: { id: 'config', endpoint_path: '/dms', http_method: 'POST' }, error: null };
        return { data: {}, error: null };
      },
      then: (resolve: any) => resolve(table === 'existing_vendor_documents' ? { data: documents, error: null } : { error: null }),
    };
    return q;
  },
  storage: { from: () => ({ download: async () => ({ data: new Blob(['pdf']), error: null }) }) },
};

mock.module('../_shared/existing-vendor-availability.ts', () => ({ existingVendorPauseResponse: () => null }));
mock.module('../_shared/auth.ts', () => ({ requireAuthenticatedUser: async () => ({ ok: true, userId: 'reviewer' }), authErrorResponse: () => new Response('', { status: 401 }) }));
mock.module('../_shared/existing-vendor.ts', () => ({
  corsHeaders: {}, json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }),
  adminClient: () => admin,
  requireScreen: async () => {},
  callSapEndpoint: async () => { sapCalls += 1; return sapResponse; },
  addExistingVendorEvent: async (_admin: any, _id: string, action: string, _user: string, payload: any) => { events.push({ action, payload }); },
}));
(globalThis as any).Deno = { serve: (value: any) => { handler = value; } };
await import('./index.ts');

const invoke = () => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ id: 'record' }) }));
beforeEach(() => {
  record = { id: 'record', tenant_id: 'company', status: 'reconciled', sap_vendor_code: 'V100', bp_number: 'BP100' };
  documents = [{ id: 'doc1', file_path: 'record/one.pdf', file_name: 'one.pdf', document_type: 'pan_card', mime_type: 'application/pdf' }];
  dataVerified = true; sapResponse = { success: true }; sapCalls = 0; writes.length = 0; events.length = 0;
});

test('DMS refuses completion before all-field overall data verification', async () => {
  dataVerified = false;
  const response = await invoke();
  expect(response.status).toBe(409);
  expect(sapCalls).toBe(0);
  expect(writes).toHaveLength(0);
  expect(events).toHaveLength(0);
});

test('successful DMS records every confirmed document and completes the record', async () => {
  const response = await invoke();
  expect(response.status).toBe(200);
  expect(sapCalls).toBe(1);
  expect(writes[0].value.status).toBe('completed');
  expect(events[0].payload.details.documents).toEqual([{ id: 'doc1', file_path: 'record/one.pdf', success: true }]);
});

test('SAP failure leaves DMS and completion unchanged', async () => {
  sapResponse = { MESSAGES: [{ MSGTYP: 'E', MSG_TEXT: 'DMS rejected' }] };
  const response = await invoke();
  expect(response.status).toBe(400);
  expect(writes).toHaveLength(0);
  expect(events).toHaveLength(0);
});

test('no current documents cannot produce a completed DMS status', async () => {
  documents = [];
  const response = await invoke();
  expect(response.status).toBe(409);
  expect(writes).toHaveLength(0);
  expect(events).toHaveLength(0);
});
