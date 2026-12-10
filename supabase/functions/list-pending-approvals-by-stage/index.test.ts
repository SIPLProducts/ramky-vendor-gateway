import { expect, mock, test } from 'bun:test';
const buyer='buyer', caller='jayavardhan';
const vendors=Array.from({length:160},(_,i)=>({id:`vendor-${i}`,user_id:buyer,invitation_id:null,tenant_id:'company',trade_name:i===0?'Sarita':`Vendor ${i}`,created_at:'2026-12-09T00:00:00Z'}));
const tables: Record<string, any[]>={
 buyer_approval_flows:[{id:'flow',buyer_user_id:buyer,finance_2_user_id:caller,skip_finance_2:false,tenant_id:'company'}],
 vendors,
 vendor_invitations:[],
 vendor_approval_progress:vendors.map(v=>({id:`progress-${v.id}`,vendor_id:v.id,stage:'FINANCE_2',status:'pending',level_number:1})),
 profiles:[{id:buyer,full_name:'Ajay Babu',email:'buyer@example.test'}],
 tenants:[{id:'company',name:'Company'}],
};
let failTable='', handler: (req: Request)=>Promise<Response>;
const filters: number[]=[];
class Query {
 conditions: ((r:any)=>boolean)[]=[]; fromIndex=0; toIndex=499;
 constructor(private table:string){}
 select(){return this;}
 eq(key:string,value:any){this.conditions.push(r=>r[key]===value);return this;}
 in(key:string,values:any[]){filters.push(values.length);this.conditions.push(r=>values.includes(r[key]));return this;}
 order(){return this;}
 range(from:number,to:number){this.fromIndex=from;this.toIndex=to;return this;}
 then(resolve:any,reject:any){return Promise.resolve({data:this.table===failTable?null:(tables[this.table]??[]).filter(r=>this.conditions.every(c=>c(r))).slice(this.fromIndex,this.toIndex+1),error:this.table===failTable?{message:'414 Request-URI Too Large'}:null}).then(resolve,reject);}
}
mock.module('https://esm.sh/@supabase/supabase-js@2.45.0',()=>({createClient:()=>({from:(table:string)=>new Query(table)})}));
mock.module('npm:@supabase/supabase-js@2.120.0/cors',()=>({corsHeaders:{'Access-Control-Allow-Origin':'*'}}));
mock.module('../_shared/auth.ts',()=>({requireAuthenticatedUser:async()=>({ok:true,userId:caller}),authErrorResponse:()=>new Response('',{status:401})}));
(globalThis as any).Deno={env:{get:()=> 'configured'},serve:(h:any)=>{handler=h;}};
await import('./index.ts');
const invoke=()=>handler(new Request('https://example.test',{method:'POST',body:JSON.stringify({stage:'FINANCE_2'})}));
test('Finance 2 returns existing pending on-behalf applications across 160 records with bounded internal URLs',async()=>{
 const response=await invoke();const body=await response.json();
 expect(response.status).toBe(200);expect(body.items).toHaveLength(160);
 expect(body.items[0].vendorName).toBe('Sarita');expect(body.items[0].buyerName).toBe('Ajay Babu');
 expect(body.items[0].progressId).toBe('progress-vendor-0');expect(Math.max(...filters)).toBeLessThanOrEqual(40);
});
test('internal progress lookup failure is visible, not HTTP 200 with empty items',async()=>{
 failTable='vendor_approval_progress'; const response=await invoke(); failTable='';
 expect(response.status).toBe(500);expect((await response.json()).error).toContain('414 Request-URI Too Large');
});
test('skipped Finance 2 remains excluded',async()=>{
 tables.buyer_approval_flows[0].skip_finance_2=true;
 const response=await invoke();tables.buyer_approval_flows[0].skip_finance_2=false;
 expect((await response.json()).items).toEqual([]);
});
