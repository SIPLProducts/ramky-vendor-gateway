import { test, expect } from 'bun:test';
import { applyExistingVendorFilters, loadExportSummaries, loadExportDetails, buildExportTable } from './existingVendorExport.ts';
const record = (id = '1') => ({ id, approval_mode: 'direct_reconciliation', current_sap_snapshot: { gstin: '001234', legal_name: 'Example Ltd', account_number: '000001234567', ifsc_code: 'BANK0000123' }, vendor_submitted_data: { organization: { legalName: 'Example Ltd' }, statutory: { gstin: '001234', pan: '=NOT_A_FORMULA', isMsmeRegistered: false, panHolderName: 'Example Person', msmeEnterpriseName: 'STALE' }, bank: { accountNumber: '000001234567', ifscCode: 'BANK0000123', accountHolderName: 'Example Holder' }, financial: { turnoverYear1: '25000' } }, sap_master_snapshot: { gstin: 'OLD' }, kyc_api_results: {} });
const summary = id => ({ id, reference_number: 'E00001', existing_vendor_ref_number: 'E00001', vendor_name: 'Example Ltd', sap_vendor_code: '000123', buyer_company: 'Example Company', verification_status: 'Verified', dms_status: 'Synced', overall_status: 'Completed' });
test('exports all pages even when the server returns fewer rows than requested', async () => {
 const calls = [];
 const rows = await loadExportSummaries(async (from, to) => { calls.push([from,to]); return { data: Array.from({length: Math.min(3, 11-from)}, (_,i) => summary(String(from+i))), count: 11 }; });
 expect(rows.length).toBe(11); expect(calls.map(c=>c[0])).toEqual([0,3,6,9]); expect(rows[0].overall_status).toBe('Completed');
});
test('failed or inconsistent list reads cannot become partial downloads', async () => {
 await expect(loadExportSummaries(async () => ({ data: [], count: 1 }))).rejects.toThrow('incomplete');
 await expect(loadExportSummaries(async () => ({ data: null, error: 'denied', count: null }))).rejects.toThrow('No file');
 let n=0; await expect(loadExportSummaries(async () => ({ data: [summary(String(n++))], count: n===1?3:2 }))).rejects.toThrow('changed');
});
test('empty list exports no rows', async () => { expect(await loadExportSummaries(async () => ({data:[],count:0}))).toEqual([]); });
test('export uses the same search and status restrictions as the screen', () => {
 const calls=[]; const request={or:v=>{calls.push(['or',v]);return request;},eq:(k,v)=>{calls.push([k,v]);return request;}};
 applyExistingVendorFilters(request,{search:'Acme%_,()',verification:'Pending',overall:'Completed',dms:'Synced'});
 expect(calls).toEqual([['or','reference_number.ilike.%Acme%,vendor_name.ilike.%Acme%,sap_vendor_code.ilike.%Acme%'],['verification_status','Pending'],['overall_status','Completed'],['dms_status','Synced']]);
});
test('detail reads are bounded, ordered and preserve matching record identity', async () => {
 let active=0,max=0; const progress=[];
 const rows=Array.from({length:11},(_,i)=>summary(String(i)));
 const result=await loadExportDetails(rows,async id=>{max=Math.max(max,++active);await Promise.resolve();active--;return record(id);},(n,total)=>progress.push([n,total]));
 expect(max).toBeLessThanOrEqual(3);expect(result.map(r=>r.id)).toEqual(rows.map(r=>r.id));expect(progress.at(-1)).toEqual([11,11]);
 await expect(loadExportDetails(rows,async()=>{throw Error('denied');},()=>{})).rejects.toThrow('No file');
 await expect(loadExportDetails([summary('one')],async()=>record('other'),()=>{})).rejects.toThrow('No file');
});
test('one vendor per row with adjacent SAP/submitted GST values and text identifiers', () => {
 const table=buildExportTable([summary('1')],[record()]);expect(table.rows.length).toBe(1);
 const i=table.columns.findIndex(c=>c.header==='GSTIN — Current SAP');
 expect(table.columns[i+1].header).toBe('GSTIN — Vendor Submitted');expect(table.rows[0][i].value).toBe('001234');expect(table.rows[0][i+1].value).toBe('001234');expect(table.rows[0][i].comparison).toBe('Matched');
 expect(table.rows[0][2].value).toBe('000123');expect(table.rows[0][9].value).toBe('Completed');expect(table.rows[0][5].value).toBe('Direct To Reconciliation');
});
test('no saved comparison never falls back to original SAP or invents a match', () => {
 const r=record();r.current_sap_snapshot={};const t=buildExportTable([summary('1')],[r]);const i=t.columns.findIndex(c=>c.header==='GSTIN — Current SAP');expect(t.rows[0][i].value).toBe('');expect(t.rows[0][i].comparison).toBe('Not Compared');expect(t.rows[0][10].value).toBe('Not Compared');
});
test('bank identifiers stay masked, MSME No blanks entity, and holder names stay separate', () => {
 const t=buildExportTable([summary('1')],[record()]);const value=label=>t.rows[0][t.columns.findIndex(c=>c.header===label)].value;
 expect(value('Account Number — Vendor Submitted')).toBe('••••4567');expect(value('IFSC Code — Current SAP')).toBe('••••0123');
 expect(value('MSME Entity Name — Vendor Submitted')).toBe('');expect(value('PAN Holder Name — Vendor Submitted')).toBe('Example Person');expect(value('Legal Name — Vendor Submitted')).toBe('Example Ltd');expect(value('Account Holder Name — Vendor Submitted')).toBe('Example Holder');
 expect(JSON.stringify(t)).not.toContain('000001234567');expect(JSON.stringify(t)).not.toContain('STALE');
});
test('MSME Yes displays entity, differences remain distinct, and extra saved data is included', () => {
 const r=record();r.vendor_submitted_data.statutory.isMsmeRegistered=true;r.vendor_submitted_data.statutory.msmeEnterpriseName='Example MSME';r.vendor_submitted_data.statutory.gstin='DIFFERENT';
 const t=buildExportTable([summary('1')],[r]);const cell=label=>t.rows[0][t.columns.findIndex(c=>c.header===label)];
 expect(cell('MSME Entity Name — Vendor Submitted').value).toBe('Example MSME');expect(cell('GSTIN — Vendor Submitted').comparison).toBe('Different');expect(cell('Financial Turnover Year1 — Vendor Submitted').value).toBe('25000');expect(cell('PAN — Vendor Submitted').value).toBe('=NOT_A_FORMULA');
});
test('extra structured submitted rows retain values without leaking credentials or inactive MSME names', () => {
 const r=record();r.vendor_submitted_data.msme={name:'STALE LEGACY'};r.vendor_submitted_data.financial.rows=[{year:'2026',amount:123}];r.vendor_submitted_data.customFieldValues={password:'PRIVATE SECRET'};
 const t=buildExportTable([summary('1')],[r]);expect(t.columns.some(c=>c.header==='Financial Rows 1 Amount — Vendor Submitted')).toBe(true);expect(JSON.stringify(t)).not.toContain('PRIVATE SECRET');expect(JSON.stringify(t)).not.toContain('STALE LEGACY');
});

test('exports both saved references without substituting the SAP code or renumbering legacy records', () => {
 const rows = [summary('1'), {...summary('2'),reference_number:'20261216001',existing_vendor_ref_number:'20261216001'}, {...summary('3'),reference_number:null,existing_vendor_ref_number:null}];
 const t = buildExportTable(rows, rows.map(s=>record(s.id)));
 expect(t.columns.slice(0,3).map(c=>c.header)).toEqual(['Reference Number','Existing Vendor Ref Number','SAP Vendor Code']);
 expect(t.rows.map(r=>r.slice(0,3).map(c=>c.value))).toEqual([['E00001','E00001','000123'],['20261216001','20261216001','000123'],['Not submitted','Not submitted','000123']]);
});
