import { describe, expect, test } from 'bun:test';
import { idBatches, readFilteredRows, readInBatches } from './batchedQuery.ts';

describe('bounded vendor requests', () => {
  test('160 companies never create a single oversized UUID filter', () => {
    const ids = Array.from({length:160}, (_,i) => `00000000-0000-4000-8000-${String(i).padStart(12,'0')}`);
    expect(idBatches(ids).map(b => b.length)).toEqual([40,40,40,40]);
    expect(idBatches(ids).flat()).toEqual(ids);
    expect(Math.max(...idBatches(ids).map(b => encodeURIComponent(b.join(',')).length))).toBeLessThan(2000);
  });
  test('retains both vendor and company restrictions across all batches', async () => {
    const companies = Array.from({length:160}, (_,i) => `tenant-${i}`);
    const calls = [];
    const result = await readFilteredRows(['Sarita','Sundram'], companies, async (vendors, tenants) => {
      calls.push([vendors, tenants]);
      return { data: [{id: tenants[0]}], error: null };
    });
    expect(calls).toHaveLength(4);
    expect(calls.every(([v,t]) => v.join(',') === 'Sarita,Sundram' && t.length === 40)).toBe(true);
    expect(result.map(r => r.id)).toEqual(['tenant-0','tenant-40','tenant-80','tenant-120']);
  });
  test('date-filtered batches preserve December results and exclude October records', async () => {
    const records = [{id:'Sarita', created_at:'2026-12-09T10:01:00Z'}, {id:'Sundram', created_at:'2026-12-09T07:10:00Z'}, {id:'old',created_at:'2026-10-31T23:59:59Z'}];
    const from = '2026-11-10T00:00:00Z', to = '2026-12-10T23:59:59.999Z';
    const result = await readFilteredRows(null, null, async () => ({ data: records.filter(r => r.created_at >= from && r.created_at <= to), error: null }));
    expect(result.map(r => r.id)).toEqual(['Sarita','Sundram']);
  });
  test('reads beyond the server page cap and does not mask failures', async () => {
    const records = Array.from({length:501},(_,i) => ({id:String(i)}));
    expect(await readInBatches(['vendor'], async (_b,from,to) => ({data:records.slice(from,to+1), error:null}))).toHaveLength(501);
    await expect(readInBatches(['vendor'], async () => ({data:null, error:{message:'414 Request-URI Too Large'}}))).rejects.toThrow('414 Request-URI Too Large');
  });
  test('empty scope never queries the database', async () => {
    let called = false;
    expect(await readFilteredRows([], null, async () => { called=true; return {data:[],error:null}; })).toEqual([]);
    expect(called).toBe(false);
  });
});
