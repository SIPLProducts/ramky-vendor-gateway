// Real dependency loading: do not mock npm/esm imports in this regression.
let handler: ((request: Request) => Response | Promise<Response>) | undefined;
const originalServe = Deno.serve;
try {
  Deno.serve = ((callback: typeof handler) => {
    handler = callback;
    return {};
  }) as typeof Deno.serve;
  await import('./index.ts');
} finally {
  Deno.serve = originalServe;
}

Deno.test('Finance queue starts with real dependencies and answers browser preflight', async () => {
  if (!handler) throw new Error('Function did not register its request handler');
  const response = await handler(new Request('http://localhost', { method: 'OPTIONS' }));
  if (response.status !== 200) throw new Error(`Preflight returned ${response.status}`);
  if (response.headers.get('Access-Control-Allow-Origin') !== '*') throw new Error('Missing CORS origin');
  if (!response.headers.get('Access-Control-Allow-Headers')?.toLowerCase().includes('authorization')) {
    throw new Error('Preflight does not permit authorization');
  }
});

Deno.test('Finance queue requires authentication and retains CORS on auth errors', async () => {
  if (!handler) throw new Error('Function did not register its request handler');
  const response = await handler(new Request('http://localhost', {
    method: 'POST', body: JSON.stringify({ stage: 'FINANCE_2' }),
  }));
  if (response.status !== 401) throw new Error(`Unauthenticated call returned ${response.status}`);
  if (response.headers.get('Access-Control-Allow-Origin') !== '*') throw new Error('Missing error CORS');
});