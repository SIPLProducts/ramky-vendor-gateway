import { REVIEW_FIELDS, LABELS, sourceValue, displayValue, reviewComparison, submittedReviewName, msmeNameApplicable, approvalRouteLabel, type Revalidation } from './existingVendorReconciliation';

export interface ExportFilters { search: string; verification: string; overall: string; dms: string }
export const SUMMARY_COLUMNS = 'id,tenant_id,sap_vendor_code,bp_number,vendor_name,existing_vendor_code,existing_vendor_name,reference_number,existing_vendor_ref_number,status,created_at,updated_at,submitted_at,verification_status,acknowledged_at,acknowledged_by,acknowledgement_remark,dms_status,overall_status,buyer_company';
export function applyExistingVendorFilters(request: any, filters: ExportFilters) {
  const safe = filters.search.trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').slice(0, 100).replace(/[_%]/g, '');
  if (safe) request = request.or(`reference_number.ilike.%${safe}%,vendor_name.ilike.%${safe}%,sap_vendor_code.ilike.%${safe}%`);
  if (filters.verification) request = request.eq('verification_status', filters.verification);
  if (filters.overall) request = request.eq('overall_status', filters.overall);
  if (filters.dms) request = request.eq('dms_status', filters.dms);
  return request;
}
export async function loadExportSummaries(read: (from: number, to: number) => Promise<{ data: any[] | null; error?: unknown; count: number | null }>) {
  const rows: any[] = []; let total: number | undefined;
  do {
    const result = await read(rows.length, rows.length + 199);
    if (result.error || !Array.isArray(result.data) || result.count == null) throw new Error('Unable to load all vendors. No file was downloaded.');
    if (total !== undefined && total !== result.count) throw new Error('Vendor records changed during export. Please try again.');
    total = result.count;
    if (!result.data.length && rows.length < total) throw new Error('The vendor list is incomplete. Please try again.');
    rows.push(...result.data);
  } while (rows.length < total!);
  if (rows.length !== total || new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Vendor records changed during export. Please try again.');
  return rows;
}
export async function loadExportDetails(rows: any[], read: (id: string) => Promise<Revalidation>, progress: (done: number, total: number) => void) {
  const details = new Array<Revalidation>(rows.length); let next = 0; let done = 0; let failed = false;
  await Promise.all(Array.from({ length: Math.min(3, rows.length) }, async () => {
    while (!failed && next < rows.length) {
      const index = next++;
      try {
        const record = await read(rows[index].id);
        if (!record || record.id !== rows[index].id || !record.vendor_submitted_data || !record.current_sap_snapshot) throw new Error('Saved vendor details are incomplete.');
        details[index] = record; progress(++done, rows.length);
      } catch { failed = true; throw new Error('Unable to load all saved vendor details. No file was downloaded. Please try again.'); }
    }
  }));
  return details;
}
export type ExportCell = { value: string; comparison?: string; kind: 'identity' | 'sap' | 'submitted' | 'status' };
export type ExportColumn = { header: string; kind: ExportCell['kind']; width: number };
const identity = ['Reference Number', 'Existing Vendor Ref Number', 'SAP Vendor Code', 'Vendor Name', 'Company', 'Approval Route', 'Submitted Date', 'Vendor Data', 'DMS', 'Overall Status', 'Saved SAP Comparison'];
const names = ['pan_holder_name', 'msme_entity_name'] as const;
const nameLabels = { pan_holder_name: 'PAN Holder Name', msme_entity_name: 'MSME Entity Name' };
const text = (value: unknown) => value == null ? '' : String(value);
const humanize = (value: string) => value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_.]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
// Extra submitted fields keep their section labels; metadata and sensitive payloads are never workbook columns.
function extraSubmitted(record: Revalidation) {
  const output: Record<string, string> = {};
  const consumed = new Set(['legalName','legal_name','tradeName','trade_name','pan','gstin','msmeNumber','msme_number','accountNumber','account_number','ifscCode','ifsc_code','panHolderName','msmeEnterpriseName','accountHolderName','registeredEmail','registeredPhone','registeredAddress','registeredAddressLine2','registeredAddressLine3','registeredAddressLine4','registeredCity','registeredPincode','state','country','msmeCategory','materialGroupVendor','vendorCategory','vendorLocation']);
  function visit(value: any, path: string[]) {
    const key = path[path.length - 1] || '';
    if (/token|password|secret|document|file_path|filePath|credit_period_expected|formFormat|kyc|validation/i.test(key)) return;
    if (consumed.has(key)) return;
    if (!msmeNameApplicable(record) && (key === 'enterpriseName' || path[0] === 'msme' && ['name','enterprise_name','enterpriseName'].includes(key))) return;
    if (value && typeof value === 'object' && !Array.isArray(value)) { for (const [k, v] of Object.entries(value)) visit(v, [...path, k]); return; }
    if (value == null || value === '') return;
    if (Array.isArray(value) && value.some(item => item && typeof item === 'object')) {
      value.forEach((item, index) => visit(item, [...path, String(index + 1)])); return;
    }
    const raw = Array.isArray(value) ? value.filter(v => ['string','number','boolean'].includes(typeof v)).join(', ') : typeof value === 'boolean' ? value ? 'Yes' : 'No' : text(value);
    if (!raw) return;
    output[path.join('.')] = /account|ifsc|iban|swift/i.test(key) && !/holder|type|name|status/i.test(key) ? displayValue('account_number', raw) : raw;
  }
  visit(record.vendor_submitted_data, []);
  return output;
}
export function buildExportTable(summaries: any[], details: Revalidation[]) {
  const extras = details.map(extraSubmitted);
  const extraKeys = [...new Set(extras.flatMap(Object.keys))].sort();
  const columns: ExportColumn[] = identity.map((header, i) => ({ header, kind: i >= 7 ? 'status' : 'identity', width: i === 3 || i === 4 ? 30 : 24 }));
  const fields = [...REVIEW_FIELDS, ...names];
  for (const field of fields) for (const kind of ['sap','submitted'] as const) columns.push({ header: `${LABELS[field as keyof typeof LABELS] || nameLabels[field as keyof typeof nameLabels]} — ${kind === 'sap' ? 'Current SAP' : 'Vendor Submitted'}`, kind, width: field === 'address' ? 45 : 28 });
  for (const key of extraKeys) columns.push({ header: `${humanize(key)} — Vendor Submitted`, kind: 'submitted', width: 28 });
  const rows = summaries.map((summary, i) => {
    const record = details[i]; const hasSap = Object.keys(record.current_sap_snapshot).length > 0;
    const values = [summary.reference_number || 'Not submitted', summary.existing_vendor_ref_number || 'Not submitted', summary.sap_vendor_code, summary.vendor_name, summary.buyer_company, approvalRouteLabel(record), summary.submitted_at, summary.verification_status, summary.dms_status, summary.overall_status, hasSap ? 'Saved Comparison' : 'Not Compared'];
    const row: ExportCell[] = values.map((value, index) => ({ value: text(value), kind: columns[index].kind }));
    for (const field of fields) {
      const isName = names.includes(field as any);
      const sap = isName ? record.current_sap_snapshot[field] : sourceValue(record.current_sap_snapshot, field as any);
      const submitted = isName ? submittedReviewName(record, field as any) : sourceValue(record.vendor_submitted_data, field as any);
      const comparison = !hasSap ? 'Not Compared' : isName ? undefined : reviewComparison(record, field as any);
      row.push({ value: isName ? text(sap) : sap ? displayValue(field as any, sap) : '', kind: 'sap', comparison }, { value: isName ? text(submitted) : submitted ? displayValue(field as any, submitted) : '', kind: 'submitted', comparison });
    }
    for (const key of extraKeys) row.push({ value: extras[i][key] || '', kind: 'submitted' });
    return row;
  });
  return { columns, rows };
}
