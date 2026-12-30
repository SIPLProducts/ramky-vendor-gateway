export const FIELDS = ['legal_name', 'trade_name', 'pan', 'gstin', 'msme_number', 'account_number', 'ifsc_code'] as const;
export type CoreField = typeof FIELDS[number];
export type Field = CoreField;
export const ADDITIONAL_FIELDS = ['email', 'phone', 'address', 'city', 'postal_code', 'region', 'country', 'account_holder_name', 'msme_category', 'material_group', 'vendor_category', 'location'] as const;
export type AdditionalField = typeof ADDITIONAL_FIELDS[number];
export const REVIEW_FIELDS = [...FIELDS, ...ADDITIONAL_FIELDS] as const;
export type ReviewField = CoreField | AdditionalField;
export const LABELS: Record<ReviewField, string> = {
  legal_name: 'Legal Name', trade_name: 'Trade Name', pan: 'PAN', gstin: 'GSTIN', msme_number: 'MSME Number', account_number: 'Account Number', ifsc_code: 'IFSC Code',
  email: 'Email', phone: 'Phone', address: 'Address', city: 'City', postal_code: 'Postal Code', region: 'State / Region Code', country: 'Country', account_holder_name: 'Account Holder Name', msme_category: 'MSME Category', material_group: 'Material Group', vendor_category: 'Vendor Category', location: 'Location Classification',
};
export type Values = Partial<Record<ReviewField, unknown>> & Record<string, any>;
export interface Decision { decision: 'accept_vendor' | 'retain_sap'; status?: string }
export interface FieldAcknowledgement {
  field: ReviewField; comparison: 'Matched' | 'Different' | 'Missing Data'; remark: string;
  acknowledged_by: string; acknowledged_by_name: string; acknowledged_at: string; review_identity: string;
}
export interface Revalidation {
  id: string; approval_mode?: 'direct_reconciliation' | 'standard_approval'; vendor_name?: string; sap_vendor_code?: string; bp_number?: string; status: string;
  updated_at?: string; acknowledged_at?: string | null; acknowledged_by?: string | null; acknowledgement_remark?: string | null; acknowledged_snapshot?: string | null; dms_synced_at?: string | null; verification_status?: string; overall_status?: string;
  field_acknowledgements?: Partial<Record<ReviewField, FieldAcknowledgement>>;
  reference_number?: string | null; sap_reference_number?: string | null; existing_vendor_ref_number?: string | null; buyer_company?: string | null; invited_by_name?: string | null;
  invited_by_email?: string | null; gstin?: string | null; location?: string | null;
  sap_master_snapshot: Values; current_sap_snapshot: Values; vendor_submitted_data: Values;
  kyc_api_results: Record<string, any>;
  reconciliation_decisions: Partial<Record<CoreField, Decision>>; clarification_fields?: string[];
}

export function sapComparisonReference(record: Revalidation): string {
  const value = record.sap_reference_number ?? record.current_sap_snapshot?.sap_reference_number;
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

const PATHS: Record<ReviewField, string[][]> = {
  legal_name: [['legal_name'], ['legalName'], ['name'], ['organization', 'legalName'], ['international', 'company', 'companyName'], ['gst', 'name'], ['gst', 'legalName'], ['pan', 'name'], ['pan', 'holderName']],
  trade_name: [['trade_name'], ['tradeName'], ['organization', 'tradeName'], ['gst', 'trade_name'], ['gst', 'tradeName']],
  pan: [['pan'], ['statutory', 'pan'], ['pan', 'number'], ['pan', 'pan']],
  gstin: [['gstin'], ['statutory', 'gstin'], ['gst', 'gstin']],
  msme_number: [['msme_number'], ['statutory', 'msmeNumber'], ['udyamNumber'], ['msme', 'msme'], ['msme', 'udyamNumber']],
  account_number: [['account_number'], ['accountNumber'], ['bank', 'accountNumber'], ['international', 'bank', 'accountNumber'], ['bank', 'account']],
  ifsc_code: [['ifsc_code'], ['ifsc'], ['bank', 'ifscCode'], ['international', 'bank', 'swiftCode'], ['bank', 'ifsc']],
  email: [['email'], ['address', 'registeredEmail'], ['international', 'company', 'email1'], ['contact', 'ceoEmail']],
  phone: [['phone'], ['address', 'registeredPhone'], ['international', 'company', 'contact1'], ['contact', 'ceoPhone']],
  address: [['address'], ['international', 'company', 'addressLine1']],
  city: [['city'], ['address', 'registeredCity'], ['international', 'company', 'city']],
  postal_code: [['postal_code'], ['address', 'registeredPincode']],
  region: [['region'], ['organization', 'state']],
  country: [['country'], ['organization', 'country']],
  account_holder_name: [['account_holder_name'], ['bank', 'accountHolderName']],
  msme_category: [['msme_category'], ['msme', 'category']],
  material_group: [['material_group'], ['organization', 'materialGroupVendor']],
  vendor_category: [['vendor_category'], ['organization', 'vendorCategory']],
  location: [['location'], ['organization', 'vendorLocation']],
};
export function sourceValue(source: Values | undefined, field: ReviewField): unknown {
  if (!source) return '';
  if (field === 'address' && source.address && typeof source.address === 'object' && !Array.isArray(source.address)) {
    const address = source.address as Record<string, unknown>;
    const joined = ['registeredAddress', 'registeredAddressLine2', 'registeredAddressLine3', 'registeredAddressLine4'].map(key => address[key]).filter(value => typeof value === 'string' && value.trim()).join(', ');
    if (joined) return joined;
  }
  for (const path of PATHS[field]) {
    let value: any = source;
    for (const key of path) value = value?.[key];
    if (Array.isArray(value)) {
      const joined = value.filter(item => typeof item === 'string' || typeof item === 'number').map(String).map(item => item.trim()).filter(Boolean).join(', ');
      if (joined) return joined;
    }
    if (value !== undefined && value !== null && typeof value !== 'object' && String(value).trim()) return value;
  }
  return '';
}
export function normalize(field: ReviewField, value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const text = String(value).normalize('NFKC').trim().toUpperCase();
  return ['pan', 'gstin', 'msme_number', 'account_number', 'ifsc_code'].includes(field) ? text.replace(/[\s-]+/g, '') : text.replace(/\s+/g, ' ');
}
export function displayValue(field: ReviewField, value: unknown): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  if (!text) return '—';
  return field === 'account_number' || field === 'ifsc_code' ? `••••${text.length > 4 ? text.slice(-4) : ''}` : text;
}
export function kycValue(record: Revalidation, field: CoreField): { verified: boolean; value: unknown } {
  const section = field === 'account_number' || field === 'ifsc_code' ? 'bank' : field === 'msme_number' ? 'msme' : field === 'gstin' || field === 'trade_name' || field === 'legal_name' ? 'gst' : 'pan';
  const entry = record.kyc_api_results?.[section] || record.kyc_api_results?.[field];
  if (!entry) return { verified: false, value: '' };
  const keyByField: Record<CoreField, string[]> = {
    legal_name: ['legal_name', 'legalName', 'name'], trade_name: ['trade_name', 'tradeName'], pan: ['pan', 'number'], gstin: ['gstin'], msme_number: ['msme', 'udyamNumber'], account_number: ['account', 'accountNumber'], ifsc_code: ['ifsc', 'ifsc_code', 'ifscCode'],
  };
  let value = entry.value;
  for (const key of keyByField[field]) value = value || entry.data?.[key] || entry.input?.[key];
  return { verified: entry.verified === true, value: value || '' };
}
export type NameDisplayField = 'pan_holder_name' | 'msme_entity_name';
export function msmeNameApplicable(record: Revalidation): boolean {
  return record.vendor_submitted_data?.statutory?.isMsmeRegistered === true;
}
export function submittedReviewName(record: Revalidation, field: NameDisplayField): unknown {
  if (field === 'msme_entity_name') return msmeNameApplicable(record) ? record.vendor_submitted_data?.statutory?.msmeEnterpriseName || '' : '';
  return record.vendor_submitted_data?.statutory?.panHolderName || '';
}
export function savedKycDisplay(record: Revalidation, field: CoreField | NameDisplayField | 'account_holder_name') {
  const section = ['account_holder_name', 'account_number', 'ifsc_code'].includes(field) ? 'bank' : ['msme_entity_name', 'msme_number'].includes(field) ? 'msme' : ['legal_name', 'trade_name', 'gstin'].includes(field) ? 'gst' : 'pan';
  const entry = record.kyc_api_results?.[section];
  const source = { gst: 'GST', pan: 'PAN', bank: 'Bank', msme: 'MSME' }[section];
  const keys: Record<string, string[]> = {
    legal_name: ['legal_name', 'legalName', 'name'], trade_name: ['trade_name', 'tradeName'], gstin: ['gstin'], pan: ['pan', 'number'],
    pan_holder_name: ['name', 'holder_name', 'holderName'], msme_entity_name: ['name', 'enterprise_name', 'enterpriseName'],
    account_holder_name: ['account_holder_name', 'accountHolderName', 'name', 'beneficiary_name'],
    msme_number: ['msme', 'udyamNumber'], account_number: ['account', 'accountNumber'], ifsc_code: ['ifsc', 'ifsc_code', 'ifscCode'],
  };
  const read = (data: any) => keys[field].map(key => data?.[key]).find(value => typeof value === 'string' && value.trim()) || '';
  const applicable = field !== 'msme_entity_name' || msmeNameApplicable(record);
  if (!applicable || entry?.skipped === true) return { value: '', source, origin: 'Skipped', status: 'Not Applicable', comparison: 'Not Applicable' };
  const dataValue = read(entry?.data);
  const inputValue = read(entry?.input);
  // Legacy snapshots are built from the form, not an independently retained provider response.
  const snapshot = record.vendor_submitted_data?.formFormat === 'vendor_registration_v1' || !!record.vendor_submitted_data?.organization;
  const value = field === 'account_holder_name' ? dataValue : dataValue || entry?.value || inputValue || '';
  const origin = !value ? 'No saved response value' : snapshot ? 'Form-derived snapshot' : dataValue ? 'Saved evidence data' : entry?.value ? 'Saved evidence value' : 'Request input only';
  const submitted = field === 'pan_holder_name' || field === 'msme_entity_name' ? submittedReviewName(record, field) : sourceValue(record.vendor_submitted_data, field);
  const comparison = valueComparison(value, submitted);
  const status = !snapshot && origin !== 'Request input only' && !!value && entry?.verified === true && comparison === 'Matched' ? 'Verified' : 'Pending';
  return { value, source, origin, status, comparison };
}
export type Result = 'match' | 'sap_mismatch' | 'change_detected' | 'not_verified' | 'clarification_requested';
export function compareField(record: Revalidation, field: CoreField) {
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
export function valueComparison(current: unknown, submitted: unknown, field: ReviewField = 'legal_name') {
  const sap = normalize(field, current);
  const vendor = normalize(field, submitted);
  return !sap || !vendor ? 'Missing Data' : sap === vendor ? 'Matched' : 'Different';
}
export function fieldEvidence(record: Revalidation, field: CoreField) {
  const kyc = kycValue(record, field);
  return {
    comparison: valueComparison(sourceValue(record.current_sap_snapshot, field), sourceValue(record.vendor_submitted_data, field), field),
    kycComparison: valueComparison(kyc.value, sourceValue(record.vendor_submitted_data, field), field),
    kycVerified: kyc.verified && !!normalize(field, kyc.value) && valueComparison(kyc.value, sourceValue(record.vendor_submitted_data, field), field) === 'Matched',
    ...compareField(record, field),
  };
}
export function reviewComparison(record: Revalidation, field: ReviewField) {
  return valueComparison(sourceValue(record.current_sap_snapshot, field), sourceValue(record.vendor_submitted_data, field), field);
}
export function fieldAcknowledgement(record: Revalidation, field: ReviewField) {
  const entry = record.field_acknowledgements?.[field];
  return entry?.acknowledged_at ? entry : undefined;
}
export function acknowledgedFieldCount(record: Revalidation) {
  return REVIEW_FIELDS.filter(field => !!fieldAcknowledgement(record, field)).length;
}
export function allFieldsAcknowledged(record: Revalidation) {
  return acknowledgedFieldCount(record) === REVIEW_FIELDS.length;
}
export function dataVerificationStatus(record: Revalidation): 'Verified' | 'Pending' {
  if (record.status === 'completed' && record.dms_synced_at) return 'Verified';
  return record.acknowledged_at && allFieldsAcknowledged(record) ? 'Verified' : 'Pending';
}
export function overallReviewStatus(record: Revalidation): 'Pending Review' | 'Pending DMS' | 'Completed' {
  const verified = dataVerificationStatus(record) === 'Verified';
  if (verified && record.dms_synced_at) return 'Completed';
  return verified ? 'Pending DMS' : 'Pending Review';
}
/** Data acknowledgement unlocks DMS without a separate Reconciled transition. */
export function canSyncVendorDms(record: Revalidation): boolean {
  return dataVerificationStatus(record) === 'Verified' && !!record.updated_at &&
    ['reconciliation_pending', 'under_review', 'reconciled', 'synced_to_sap'].includes(record.status);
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
  const applicable: CoreField[] = ['pan', 'account_number', 'ifsc_code'];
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

/** Saved previews must never trigger the live SAP comparison action. */
export function reviewLoadAction(readOnly: boolean): 'detail' | 'compare' {
  return readOnly ? 'detail' : 'compare';
}

/** Queue progress reflects saved review and DMS facts, not the invitation route. */
export function approvalRouteLabel(record: Revalidation): string {
  return record.approval_mode === 'standard_approval' ? 'Standard Approval' : record.approval_mode === 'direct_reconciliation' ? 'Direct To Reconciliation' : '—';
}
export function reconciliationQueueStatus(record: Revalidation): 'Pending Vendor Data' | 'Pending Vendor DMS Sync' | 'Completed' {
  const status = overallReviewStatus(record);
  return status === 'Completed' ? 'Completed' : status === 'Pending DMS' ? 'Pending Vendor DMS Sync' : 'Pending Vendor Data';
}
export function inReconciliationQueue(record: Revalidation): boolean {
  return reconciliationQueueStatus(record) !== 'Completed';
}
