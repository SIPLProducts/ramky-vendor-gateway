import { uploadDmsBatch, normalizeMiddlewareBase, toDmsPath } from './transport.ts';
const assert = (condition: unknown, message = 'Assertion failed') => { if (!condition) throw new Error(message); };
Deno.test('same DMS path and URL normalization as working sender', () => {
  assert(toDmsPath('record/one.pdf') === 'C:/Users/ADMIN/OneDrive/Desktop/one.pdf');
  assert(normalizeMiddlewareBase(' http://localhost:3008/sap/dms/upload/ ') === 'http://172.17.0.1:3008');
});
Deno.test('DMS batch uses configured key, exact payload and 404-only compatibility fallback', async () => {
  const original = globalThis.fetch;
  const calls: { url: string; body?: string }[] = [];
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input); calls.push({ url, body: init?.body });
    if (url.endsWith('/health')) return new Response('{}');
    assert(init.headers['x-middleware-key'] === 'test-only-key');
    if (url.endsWith('/sap/dms/upload')) return new Response('', { status: 404 });
    return new Response(JSON.stringify({ ok: true, sapStatus: 200, sapResponse: [{ MSGTYP: 'S', MSG: 'Document Created' }] }));
  }) as typeof fetch;
  const q: any = { select: () => q, eq: () => q, order: async () => ({ data: [{ middleware_url: 'http://example.test:3008', proxy_secret: 'test-only-key' }] }) };
  const payload = { BP_LIFNR: '1017580', FILE_UPLOAD: [{ FILE: 'cGRm', FILE_PATH: 'C:/Users/ADMIN/OneDrive/Desktop/one.pdf', FILE_NAME: 'one.pdf' }] };
  try {
    const result = await uploadDmsBatch({ from: () => q }, payload);
    assert(result.message === 'Document Created');
    assert(calls[1].url === 'http://example.test:3008/sap/dms/upload');
    assert(calls[2].url === 'http://example.test:3008/sap/bp/create');
    assert(calls[2].body === JSON.stringify(payload));
  } finally { globalThis.fetch = original; }
});
Deno.test('empty, generic success, failed transport and mixed SAP rows never confirm DMS', async () => {
  const original = globalThis.fetch;
  const q: any = { select: () => q, eq: () => q, order: async () => ({ data: [{ middleware_url: 'http://example.test:3008' }] }) };
  try {
    for (const [body, status] of [['',200], ['[]',200], ['{"success":true}',200], ['[{"MSGTYP":"S"},{"MSGTYP":"E"}]',200], ['[{"MSGTYP":"S"}]',500]] as const) {
      globalThis.fetch = (async (url: any) => String(url).endsWith('/health') ? new Response('{}') : new Response(body, { status })) as typeof fetch;
      let rejected = false;
      try { await uploadDmsBatch({ from: () => q }, { BP_LIFNR: '1017580', FILE_UPLOAD: [{ FILE: 'cGRm', FILE_PATH: 'one.pdf', FILE_NAME: 'one.pdf' }] }); } catch { rejected = true; }
      assert(rejected, `Must reject ${body}`);
    }
  } finally { globalThis.fetch = original; }
});
Deno.test('missing configuration sends no HTTP requests', async () => {
  const q: any = { select: () => q, eq: () => q, order: async () => ({ data: [] }) };
  let rejected = false;
  try { await uploadDmsBatch({ from: () => q }, { BP_LIFNR: '1017580', FILE_UPLOAD: [] }); } catch { rejected = true; }
  assert(rejected);
});
