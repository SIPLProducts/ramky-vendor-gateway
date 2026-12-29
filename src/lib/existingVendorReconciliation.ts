export const FIELDS = ['legal_name', 'trade_name', 'pan', 'gstin', 'msme_number', 'account_number', 'ifsc_code'] as const;
export type Field = typeof FIELDS[number];
export const LABELS: Record<Field, string> = { legal_name: 'Legal Name', trade_name: 'Trade Name', pan: 'PAN', gstin: 'GSTIN', msme_number: 'MSME Number', account_number: 'Account Number', ifsc_code: 'IFSC Code' };
export type Values = Partial<Record<Field, unknown>> & Record<string, any>;
export interface Decision { decision: 'accept_vendor' | 'retain_sap'; status?: string }
export interface Revalidation {
  id: string; vendor_name?: string; sap_vendor_code?: string; bp_number?: string; status: string;
  updated_at?: string; acknowledged_at?: string | null; acknowledged_by?: string | null; acknowledgement_remark?: string | null; acknowledged_snapshot?: string | null; dms_synced_at?: string | null; verification_status?: string;
  reference_number?: string | null; buyer_company?: string | null; invited_by_name?: string | null;
  invited_by_email?: string | null; gstin?: string | null; location?: string | null;
  sap_master_snapshot: Values; current_sap_snapshot: Values; vendor_submitted_data: Values;
  kyc_api_results: Record<string, any>;
  reconciliation_decisions: Partial<Record<Field, Decision>>; clarification_fields?: string[];
}

const PATHS: Record<Field, string[][]> = {
  legal_name: [['legal_name'], ['legalName'], ['name'], ['organization', 'legalName'], ['international', 'company', 'companyName'], ['gst', 'name'], ['gst', 'legalName'], ['pan', 'name']],
  trade_name: [['trade_name'], ['tradeName'], ['organization', 'tradeName'], ['gst', 'trade_name'], ['gst', 'tradeName']],
  pan: [['pan'], ['statutory', 'pan'], ['pan', 'pan'], ['pan', 'number']],
  gstin: [['gstin'], ['statutory', 'gstin'], ['gst', 'gstin']],
  msme_number: [['msme_number'], ['statutory', 'msmeNumber'], ['udyamNumber'], ['msme', 'msme'], ['msme', 'udyamNumber']],
  account_number: [['account_number'], ['accountNumber'], ['bank', 'accountNumber'], ['international', 'bank', 'accountNumber'], ['bank', 'account']],
  ifsc_code: [['ifsc_code'], ['ifsc'], ['bank', 'ifscCode'], ['international', 'bank', 'swiftCode'], ['bank', 'ifsc']],
};
export function sourceValue(source: Values | undefined, field: Field): unknown {
  if (!source) return '';
  for (const path of PATHS[field]) {
    let value: any = source;
    for (const key of path) value = value?.[key];
    if (value !== undefined && value !== null && typeof value !== 'object' && String(value).trim()) return value;
  }
  return '';
}
export function normalize(field: Field, value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const text = String(value).normalize('NFKC').trim().toUpperCase();
  return field === 'legal_name' || field === 'trade_name' ? text.replace(/\s+/g, ' ') : text.replace(/[\s-]+/g, '');
}
export function displayValue(field: Field, value: unknown): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  if (!text) return '—';
  return field === 'account_number' || field === 'ifsc_code' ? `••••${text.length > 4 ? text.slice(-4) : ''}` : text;
}
export function kycValue(record: Revalidation, field: Field): { verified: boolean; value: unknown } {
  const section = field === 'account_number' || field === 'ifsc_code' ? 'bank' : field === 'msme_number' ? 'msme' : field === 'gstin' || field === 'trade_name' ? 'gst' : 'pan';
  const entry = record.kyc_api_results?.[section] || record.kyc_api_results?.[field];
  if (!entry) return { verified: false, value: '' };
  const keyByField: Record<Field, string[]> = {
    legal_name: ['name', 'legal_name', 'holder_name'], trade_name: ['trade_name', 'tradeName'], pan: ['pan', 'number'], gstin: ['gstin'], msme_number: ['msme', 'udyamNumber'], account_number: ['account', 'accountNumber'], ifsc_code: ['ifsc', 'ifsc_code', 'ifscCode'],
  };
  let value = entry.value;
  for (const key of keyByField[field]) value = value || entry.input?.[key] || entry.data?.[key];
  return { verified: entry.verified === true, value: value || '' };
}
export type Result = 'match' | 'sap_mismatch' | 'change_detected' | 'not_verified' | 'clarification_requested';
export function compareField(record: Revalidation, field: Field) {
  const invitation = normalize(field, sourceValue(record.sap_master_snapshot, field));
  const current = normalize(field, sourceValue(record.current_sap_snapshot, field));
  const vendor = normalize(field, sourceValue(record.vendor_submitted_data, field));
  const kyc = kycValue(record, field);
  const verified = !!vendor && kyc.verified && normalize(field, kyc.value) === vendor;
  const sapChanged = invitation !== current;
  const vendorChanged = vendor !== current;
  const clarification = record.clarification_fields?.includes(field) === true;
  const result: Result = clarification ? 'clarification_requested' : sapChanged ? 'sap_mismatch' : vendorChanged ? 'change_detected' : !verified ? 'not_verified' : 'match';
  const decision = record.reconciliation_decisions?.[field];
  const bank = field === 'account_number' || field === 'ifsc_code';
  const validDecision = decision?.decision === 'retain_sap' || decision?.decision === 'accept_vendor';
  const confirmed = decision?.status === 'confirmed' || (!bank && decision?.decision === 'retain_sap' && decision?.status !== 'rejected' && decision?.status !== 'pending');
  const resolved = !clarification && (!vendorChanged || (validDecision && confirmed));
  return { field, result, resolved, verified, sapChanged, vendorChanged, decision };
}
export function reconciliationReadiness(record: Revalidation) {
  const unresolved = FIELDS.filter(field => !compareField(record, field).resolved);
  const editable = ['reconciliation_pending', 'under_review'].includes(record.status);
  return { ready: editable && unresolved.length === 0, editable, unresolved };
}

// Display comparisons are intentionally separate from existing review eligibility.
export function valueComparison(current: unknown, submitted: unknown, field: Field = 'legal_name') {
  const sap = normalize(field, current);
  const vendor = normalize(field, submitted);
  return !sap || !vendor ? 'Missing Data' : sap === vendor ? 'Matched' : 'Different';
}
export function fieldEvidence(record: Revalidation, field: Field) {
  const kyc = kycValue(record, field);
  return {
    comparison: valueComparison(sourceValue(record.current_sap_snapshot, field), sourceValue(record.vendor_submitted_data, field), field),
    kycComparison: valueComparison(kyc.value, sourceValue(record.vendor_submitted_data, field), field),
    kycVerified: kyc.verified && !!normalize(field, kyc.value) && valueComparison(kyc.value, sourceValue(record.vendor_submitted_data, field), field) === 'Matched',
    ...compareField(record, field),
  };
}
export function eligibleDocumentIds(documents: readonly { id: string; is_current?: boolean }[]) {
  return documents.filter(doc => doc.is_current === true).map(doc => doc.id);
}
export function retainEligibleSelections(selected: readonly string[], eligible: readonly string[]) {
  const allowed = new Set(eligible);
  return [...new Set(selected)].filter(id => allowed.has(id));
}


/** Aggregate saved identifier evidence, never acknowledgement or SAP comparison. */
export function verificationStatus(record: Revalidation): 'Verified' | 'Pending' {
  const data = record.vendor_submitted_data || {};
  if (data.vendorType === 'international') return 'Pending'; // No stored international KYC contract yet.
  const applicable: Field[] = ['pan', 'account_number', 'ifsc_code'];
  if ((data.statutory?.isGstRegistered ?? data.isGstRegistered ?? data.gst?.registered) !== false) applicable.push('gstin');
  if ((data.statutory?.isMsmeRegistered ?? data.isMsmeRegistered ?? data.msme?.registered) !== false) applicable.push('msme_number');
  return applicable.every(field => fieldEvidence(record, field).kycVerified) ? 'Verified' : 'Pending';
}
export function documentSyncStatus(doc: { id: string; file_path: string; uploaded_at?: string }, events: readonly { action: string; created_at: string; details?: any }[]): 'Synced' | 'Pending' {
  const confirmed = events.some(event => event.action === 'dms_sync_completed' &&
    Array.isArray(event.details?.documents) && event.details.documents.some((file: any) =>
      file.id === doc.id && file.file_path === doc.file_path && file.success === true &&
      !!doc.uploaded_at && Date.parse(event.created_at) >= Date.parse(doc.uploaded_at)));
  return confirmed ? 'Synced' : 'Pending';
}
