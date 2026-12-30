import { beforeEach, expect, mock, test } from 'bun:test';
import { z } from 'zod';
mock.module('npm:zod@3.25.76', () => ({ z }));
let handler: (req: Request) => Promise<Response>;
const id = '11111111-1111-4111-8111-111111111111', d1 = '22222222-2222-4222-8222-222222222222', d2 = '33333333-3333-4333-8333-333333333333';
const stamp = '2026-12-30T00:00:00.000Z';
let record: any, docs: any[], events: any[], writes: any[], payloads: any[];
let verified = true, authorized = true, signedIn = true, failUpload = false, failSave = false, failEvent = false, failDownload = false, changed = false;
const admin: any = {
  rpc: async () => ({ data: verified, error: null }),
  from: (table: string) => {
    let offset = 0, updating = false;
    const q: any = {
      select: () => q, eq: () => q, order: () => q, range: (start: number) => { offset = start; return q; },
      update: (value: any) => { updating = true; writes.push({ table, value }); return q; },
      maybeSingle: async () => ({ data: updating ? failSave ? null : { id } : { ...record, updated_at: changed && payloads.length ? 'changed' : record.updated_at }, error: null }),
      then: (resolve: any) => resolve({ data: offset ? [] : table === 'existing_vendor_documents' ? docs : events, error: null }),
    }; return q;
  },
  storage: { from: (bucket: string) => ({ download: async () => { expect(bucket).toBe('existing-vendor-documents'); return { data: failDownload ? null : new Blob(['pdf']), error: null }; } }) },
};
mock.module('../_shared/existing-vendor-availability.ts', () => ({ existingVendorPauseResponse: () => null }));
mock.module('../_shared/auth.ts', () => ({ requireAuthenticatedUser: async () => ({ ok: signedIn, userId: 'reviewer' }), authErrorResponse: () => new Response('', { status: 401 }) }));
mock.module('../_shared/existing-vendor.ts', () => ({
  corsHeaders: {}, json: (body: any, status = 200) => new Response(JSON.stringify(body), { status }), adminClient: () => admin,
  requireScreen: async () => { if (!authorized) throw new Error('Not authorized'); },
  addExistingVendorEvent: async (_admin: any, _id: string, action: string, _user: string, payload: any) => { if (failEvent) throw new Error('Event save failed'); events.push({ action, created_at: '2026-12-30T01:00:00.000Z', details: payload.details }); },
}));
mock.module('./transport.ts', () => ({
  toDmsPath: (path: string) => 'C:/Users/ADMIN/OneDrive/Desktop/' + path,
  uploadDmsBatch: async (_admin: any, payload: any) => { payloads.push(payload); if (failUpload) throw new Error('SAP rejected upload'); return { message: 'Document Created', rows: [{ MSGTYP: 'S' }] }; },
}));
(globalThis as any).Deno = { serve: (value: any) => { handler = value; } };
await import('./index.ts');
const invoke = (ids = [d1], extra = {}) => handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ id, documentIds: ids, expectedUpdatedAt: stamp, ...extra }) }));
beforeEach(() => {
  record = { id, tenant_id: 'company', status: 'reconciled', sap_vendor_code: '1017580', updated_at: stamp };
  docs = [d1, d2].map((docId, i) => ({ id: docId, file_path: `${id}/${i}.pdf`, file_name: `${i}.pdf`, is_current: true, uploaded_at: stamp }));
  events = []; writes = []; payloads = []; verified = authorized = signedIn = true;
  failUpload = failSave = failEvent = failDownload = changed = false;
});
test('incomplete data acknowledgement sends nothing', async () => { verified = false; expect((await invoke()).status).toBe(409); expect(payloads).toHaveLength(0); expect(writes).toHaveLength(0); });
test('signed out and denied company/screen access sends nothing', async () => { signedIn = false; expect((await invoke()).status).toBe(401); signedIn = true; authorized = false; expect((await invoke()).status).toBe(400); expect(payloads).toHaveLength(0); });
test('empty, duplicate, foreign or previous selections are rejected', async () => { expect((await invoke([])).status).toBe(400); expect((await invoke([d1,d1])).status).toBe(400); expect((await invoke(['44444444-4444-4444-8444-444444444444'])).status).toBe(409); docs = []; expect((await invoke()).status).toBe(409); expect(payloads).toHaveLength(0); });
test('stale review and untrusted SAP/file payloads rejected', async () => { expect((await invoke([d1], { expectedUpdatedAt: '2026-12-29T00:00:00.000Z' })).status).toBe(409); expect((await invoke([d1], { BP_LIFNR: 'evil' })).status).toBe(400); expect(payloads).toHaveLength(0); });
test('only selected document is sent in exact SAP batch, partial sync stays pending', async () => { const result = await (await invoke()).json(); expect(result.success).toBe(true); expect(result.completed).toBe(false); expect(payloads).toEqual([{ BP_LIFNR: '1017580', FILE_UPLOAD: [{ FILE: 'cGRm', FILE_PATH: 'C:/Users/ADMIN/OneDrive/Desktop/0.pdf', FILE_NAME: '0.pdf' }] }]); expect(events[0].details.documents).toEqual([{ id: d1, file_path: `${id}/0.pdf`, success: true }]); expect(writes).toHaveLength(0); });
test('last selected current document completes using saved confirmations, no reupload', async () => { await invoke(); expect((await (await invoke([d1])).json()).documentCount).toBe(0); const result = await (await invoke([d2])).json(); expect(result.completed).toBe(true); expect(payloads).toHaveLength(2); expect(writes[0].table).toBe('existing_vendor_revalidations'); expect(writes[0].value.status).toBe('completed'); });
test('SAP path uses clean name while confirmation keeps the original storage path', async () => {
  const storagePath = `${id}/5fb48481-d43f-4f8b-bcb0-709fa0aa6a2a-JJMA _ Cheque.pdf`;
  docs[0].file_path = storagePath; docs[0].file_name = 'JJMA _ Cheque.pdf';
  const result = await (await invoke()).json();
  expect(payloads[0].FILE_UPLOAD[0].FILE_PATH).toBe('C:/Users/ADMIN/OneDrive/Desktop/JJMA _ Cheque.pdf');
  expect(payloads[0].FILE_UPLOAD[0].FILE_NAME).toBe('JJMA _ Cheque.pdf');
  expect(events[0].details.documents[0].file_path).toBe(storagePath);
  expect(result.documents).toEqual([{ fileName: 'JJMA _ Cheque.pdf' }]);
  expect(result.sapRows).toEqual([{ MSGTYP: 'S' }]);
  expect((await (await invoke()).json()).documentCount).toBe(0);
  expect(payloads).toHaveLength(1);
});
test('old path confirmation never completes new version', async () => { events = [{ action: 'dms_sync_completed', created_at: '2026-12-30T01:00:00.000Z', details: { documents: [{ id: d2, file_path: 'old.pdf', success: true }] } }]; expect((await (await invoke()).json()).completed).toBe(false); });
test('missing file or SAP failure preserves statuses and confirmations', async () => { failDownload = true; expect((await invoke()).status).toBe(400); expect(payloads).toHaveLength(0); failDownload = false; failUpload = true; expect((await invoke()).status).toBe(400); expect(writes).toHaveLength(0); expect(events).toHaveLength(0); });
test('changed review after upload cannot complete, reports SAP check before retry', async () => { changed = true; const res = await invoke([d1,d2]); expect(res.status).toBe(400); expect((await res.json()).error).toContain('Check SAP before retrying'); expect(writes).toHaveLength(0); });
test('failed event or completion save does not report success', async () => { failEvent = true; expect((await invoke()).status).toBe(400); failEvent = false; failSave = true; const res = await invoke([d1,d2]); expect(res.status).toBe(400); expect((await res.json()).error).toContain('Check SAP before retrying'); });
test('historic completed record does not reupload', async () => { record.status = 'completed'; record.dms_synced_at = stamp; const res = await (await invoke()).json(); expect(res.completed).toBe(true); expect(payloads).toHaveLength(0); });

for (const status of ['reconciliation_pending', 'under_review']) {
  test(`${status} with verified data syncs selected files and completes after all confirmations`, async () => {
    record.status = status;
    expect((await (await invoke()).json()).completed).toBe(false);
    expect(writes).toHaveLength(0);
    expect((await (await invoke([d2])).json()).completed).toBe(true);
    expect(writes[0].value.status).toBe('completed');
  });
  test(`${status} with incomplete acknowledgement never sends documents`, async () => {
    record.status = status; verified = false;
    expect((await invoke()).status).toBe(409); expect(payloads).toHaveLength(0); expect(writes).toHaveLength(0);
  });
}
test('approval, clarification and rejected records cannot bypass their route', async () => {
  for (const status of ['in_approval', 'clarification_pending', 'rejected', 'cancelled', 'draft']) {
    record.status = status; expect((await invoke()).status).toBe(409);
  }
  expect(payloads).toHaveLength(0);
});
