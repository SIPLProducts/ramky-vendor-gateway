const names = ['manage-existing-vendor-invitations','send-existing-vendor-invitation','claim-existing-vendor-invite','manage-existing-vendor-revalidation','list-existing-vendor-approvals','process-existing-vendor-approval','manage-existing-vendor-reconciliation','sync-existing-vendor-sap','sync-existing-vendor-dms'];
for (const name of names) {
  let handler: (req: Request) => Promise<Response>;
  const original = Deno.serve;
  try {
    Deno.serve = ((callback: typeof handler) => { handler = callback; return {}; }) as typeof Deno.serve;
    await import(`../${name}/index.ts`);
  } finally { Deno.serve = original; }
  Deno.test(`${name} pauses every request without external calls and preserves preflight`, async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (() => { calls++; throw new Error('Unexpected network access during pause'); }) as typeof fetch;
    try {
      for (const action of ['lookup','create','create_on_behalf','list','detail','comments','save','submit','approve','reject','sync','upload']) {
        const response = await handler(new Request('http://localhost', {method:'POST',body:JSON.stringify({action,token:'test',id:'test'})}));
        if (response.status !== 503 || (await response.json()).code !== 'existing_vendor_paused') throw new Error(`${action} did not pause`);
        if (response.headers.get('Access-Control-Allow-Origin') !== '*') throw new Error('Missing error CORS');
      }
      const preflight = await handler(new Request('http://localhost', {method:'OPTIONS'}));
      if (preflight.status !== 200) throw new Error('Preflight changed');
      if (calls !== 0) throw new Error('Pause performed external work');
    } finally { globalThis.fetch = originalFetch; }
  });
}
