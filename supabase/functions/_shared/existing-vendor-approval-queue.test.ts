import { describe, test, expect } from 'bun:test';
import { classifyExistingApproval, readApprovalPages } from './existing-vendor-approval-queue';
const record = { id:'vendor', status:'in_approval', approval_mode:'standard_approval', current_stage:'SCM_HEAD' };
const assigned = { revalidation_id:'vendor',stage:'SCM_HEAD',status:'pending',level_number:3 };
const previous = (status:string,level_number=1,stage='BUYER') => ({ revalidation_id:'vendor',status,level_number,stage });
describe('Existing Vendor approval queue', () => {
 test('pending only after earlier stages complete', () => expect(classifyExistingApproval(record,assigned,[previous('approved')])?.queue).toBe('pending'));
 test('earliest pending stage blocks both actions', () => expect(classifyExistingApproval(record,assigned,[previous('pending',2,'SCM_MANAGER'),previous('pending')])).toEqual({queue:'waiting',waiting_for:'BUYER'}));
 test('skipped stages do not block', () => expect(classifyExistingApproval(record,assigned,[previous('skipped')])?.queue).toBe('pending'));
 test('earlier rejection does not become waiting or actionable', () => expect(classifyExistingApproval(record,assigned,[previous('rejected')])).toBeNull());
 test('direct reconciliation is excluded', () => expect(classifyExistingApproval({...record,approval_mode:'direct_reconciliation'},assigned,[])).toBeNull());
 test('completed record is excluded', () => expect(classifyExistingApproval({...record,status:'completed'},assigned,[])).toBeNull());
 test('completed assigned stage is excluded', () => expect(classifyExistingApproval(record,{...assigned,status:'approved'},[])).toBeNull());
 test('wrong current stage without a pending predecessor cannot act', () => expect(classifyExistingApproval({...record,current_stage:'BUYER'},assigned,[])).toBeNull());
 test('prior approval moves waiting record to pending', () => {expect(classifyExistingApproval(record,assigned,[previous('pending')])?.queue).toBe('waiting');expect(classifyExistingApproval(record,assigned,[previous('approved')])?.queue).toBe('pending');});
 test('other record progress cannot block', () => expect(classifyExistingApproval(record,assigned,[{...previous('pending'),revalidation_id:'other'}])?.queue).toBe('pending'));
 test('reads all rows beyond first batch despite lower API cap',async () => { const data=Array.from({length:1107},(_,id)=>({id})); const result=await readApprovalPages(async (from,to)=>({data:data.slice(from,Math.min(to+1,from+73)),error:null})); expect(result).toEqual(data); });
 test('query failures never appear as an empty queue', async () => {await expect(readApprovalPages(async()=>({data:null,error:{message:'denied'}}))).rejects.toThrow('denied');});
});
