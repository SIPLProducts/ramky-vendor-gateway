let handler: (req: Request) => Promise<Response>;
const serve = Deno.serve;
try {
  Deno.serve = ((callback: typeof handler) => { handler = callback; return {}; }) as typeof Deno.serve;
  await import('./index.ts');
} finally { Deno.serve = serve; }
for (const existing of [true,false]) {
  Deno.test(`generic claim ${existing ? 'blocks Existing Vendor tokens' : 'checks New Vendor tokens without claiming'}`, async () => {
    const originalFetch = fetch;
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    Deno.env.set('SUPABASE_URL','https://example.test');
    Deno.env.set('SUPABASE_SERVICE_ROLE_KEY','isolated-test-key');
    let writes=0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input,init);
      if (req.method !== 'GET') writes++;
      return new Response(JSON.stringify({id:'test',email:'vendor@example.test',onboarding_type:existing?'existing_vendor':'new_vendor'}),{status:200,headers:{'Content-Type':'application/json'}});
    }) as typeof fetch;
    try {
      const response=await handler(new Request('http://localhost',{method:'POST',body:JSON.stringify({token:'test',attempt:2,checkOnly:!existing})}));
      const data=await response.json();
      if(existing && (response.status!==409 || data.code!=='wrong_vendor_process')) throw new Error('Existing token bypassed process isolation');
      if(!existing && (response.status!==200 || data.onboarding_type!=='new_vendor')) throw new Error('New Vendor process check changed');
      if(writes!==0) throw new Error('Process discrimination made a write');
    } finally {
      globalThis.fetch=originalFetch;
      if(url===undefined) Deno.env.delete('SUPABASE_URL'); else Deno.env.set('SUPABASE_URL',url);
      if(key===undefined) Deno.env.delete('SUPABASE_SERVICE_ROLE_KEY'); else Deno.env.set('SUPABASE_SERVICE_ROLE_KEY',key);
    }
  });
}
