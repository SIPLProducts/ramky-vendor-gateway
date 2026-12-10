import { describe, expect, test } from 'bun:test';
import { resolveApprovalBuyer, flowMatchesCompany, selectBuyerFlow } from './approval-routing';
import { readInBatches } from './batched-query';
describe('approval routing', () => {
  test('on-behalf vendor without invitation uses its saved buyer', () => {
    expect(resolveApprovalBuyer({user_id:'Ajay Babu'}, null)).toBe('Ajay Babu');
  });
  test('linked invitation buyer wins over creator, including unassigned invitations', () => {
    expect(resolveApprovalBuyer({user_id:'Ajay Babu'}, {created_by:'Avinash'})).toBe('Avinash');
    expect(resolveApprovalBuyer({user_id:'Ajay Babu'}, {created_by:null})).toBeNull();
  });
  test('routes only the matching company or portal-wide flow', () => {
    expect(flowMatchesCompany({tenant_id:'company-A'}, 'company-A')).toBe(true);
    expect(flowMatchesCompany({tenant_id:'company-A'}, 'company-B')).toBe(false);
    expect(flowMatchesCompany({tenant_id:null}, 'company-B')).toBe(true);
  });
  test('internal lookup failure is an error, never an empty approval list', async () => {
    await expect(readInBatches(['Sarita'], async () => ({data:null,error:{message:'414'}}))).rejects.toThrow('414');
  });
});

describe('selectBuyerFlow', () => {
  test('uses a buyer single flow even when the vendor company differs', () => {
    expect(selectBuyerFlow([{ tenant_id: 'A', id: 1 }], 'B')).toEqual({ tenant_id: 'A', id: 1 });
  });
  test('picks the matching company when the buyer has several flows', () => {
    expect(selectBuyerFlow([{ tenant_id: 'A', id: 1 }, { tenant_id: 'B', id: 2 }], 'B')).toEqual({ tenant_id: 'B', id: 2 });
  });
  test('does not route ambiguous mappings', () => {
    expect(selectBuyerFlow([{ tenant_id: 'A' }, { tenant_id: 'B' }], 'C')).toBeUndefined();
  });
});
