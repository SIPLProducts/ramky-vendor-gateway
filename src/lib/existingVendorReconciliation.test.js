import { describe, expect, test } from 'bun:test';
import { sapComparisonReference, canSyncVendorDms, approvalRouteLabel, reconciliationQueueStatus, inReconciliationQueue, FIELDS, REVIEW_FIELDS, normalize, displayValue, compareField, reconciliationReadiness, sourceValue, kycValue, valueComparison, fieldEvidence, reviewComparison, acknowledgedFieldCount, allFieldsAcknowledged, dataVerificationStatus, overallReviewStatus, eligibleDocumentIds, retainEligibleSelections, verificationStatus, documentSyncStatus, reviewLoadAction, savedKycDisplay, submittedReviewName, msmeNameApplicable } from './existingVendorReconciliation.ts';
const base = () => ({ id: 'one', status: 'under_review', sap_master_snapshot: {}, current_sap_snapshot: {}, vendor_submitted_data: {}, kyc_api_results: {}, reconciliation_decisions: {} });
describe('Existing Vendor Comparison', () => {
  test('read-only previews load saved details instead of refreshing SAP comparison', () => {
    expect(reviewLoadAction(true)).toBe('detail');
  });
  test('editable queue comparisons retain the live SAP action', () => {
    expect(reviewLoadAction(false)).toBe('compare');
  });
  test('display separates equal SAP values from KYC and preserves review eligibility', () => {
    const r = base(); r.current_sap_snapshot.pan = r.vendor_submitted_data.pan = 'ABC';
    expect(fieldEvidence(r, 'pan').comparison).toBe('Matched');
    expect(fieldEvidence(r, 'pan').kycVerified).toBe(false);
    expect(fieldEvidence(r, 'pan').sapChanged).toBe(true);
    expect(reconciliationReadiness(r).ready).toBe(true);
    r.kyc_api_results.pan = { verified: true, value: 'ABC' };
    expect(fieldEvidence(r, 'pan').kycVerified).toBe(true);
    r.kyc_api_results.pan.value = 'XYZ';
    expect(fieldEvidence(r, 'pan').kycVerified).toBe(false);
    expect(fieldEvidence(r, 'pan').kycComparison).toBe('Different');
  });
  test('display labels different and missing values without inventing matches', () => {
    expect(valueComparison('AAA', 'BBB', 'pan')).toBe('Different');
    expect(valueComparison('', '', 'pan')).toBe('Missing Data');
    expect(valueComparison('AAA', '', 'pan')).toBe('Missing Data');
    expect(valueComparison('', 'BBB', 'pan')).toBe('Missing Data');
    expect(valueComparison('  Acme   Ltd ', 'ACME LTD')).toBe('Matched');
  });
  test('only explicitly current documents are selectable and refresh removes stale selections', () => {
    const ids = eligibleDocumentIds([{ id: 'one', is_current: true }, { id: 'old', is_current: false }, { id: 'unknown' }]);
    expect(ids).toEqual(['one']);
    expect(retainEligibleSelections(['one', 'old', 'one'], ids)).toEqual(['one']);
    expect(retainEligibleSelections(['one'], ['replacement'])).toEqual([]);
  });
  test('normalizes names without removing meaningful punctuation', () => {
    expect(normalize('legal_name', '  Acme   Ltd ')).toBe('ACME LTD');
    expect(normalize('legal_name', 'A & B')).not.toBe(normalize('legal_name', 'AB'));
    expect(normalize('pan', ' ab-c 123 ')).toBe('ABC123');
    expect(normalize('account_number', '001 234')).toBe('001234');
    expect(normalize('pan', {})).toBe('');
  });
  test('does not mistake missing values for verified matches', () => {
    expect(compareField(base(), 'pan').result).toBe('not_verified');
    expect(compareField(base(), 'pan').resolved).toBe(true);
    expect(reconciliationReadiness(base()).ready).toBe(true);
  });
  test('detects SAP drift before vendor differences', () => {
    const r = base(); r.sap_master_snapshot.pan = 'AAA'; r.current_sap_snapshot.pan = 'BBB'; r.vendor_submitted_data.pan = 'CCC';
    expect(compareField(r, 'pan').result).toBe('sap_mismatch');
    r.current_sap_snapshot.pan = 'AAA'; expect(compareField(r, 'pan').result).toBe('change_detected');
  });
  test('requires successful KYC with the same normalized value', () => {
    const r = base(); r.sap_master_snapshot.pan = r.current_sap_snapshot.pan = r.vendor_submitted_data.pan = 'ABC';
    r.kyc_api_results.pan = { verified: false, value: 'ABC' };
    expect(compareField(r, 'pan').result).toBe('not_verified');
    r.kyc_api_results.pan = { verified: true, value: 'other' };
    expect(compareField(r, 'pan').result).toBe('not_verified');
    r.kyc_api_results.pan.value = ' abc '; expect(compareField(r, 'pan').result).toBe('match');
  });
  test('bank acceptance fails closed until server second review approval', () => {
    const r = base();
    for (const field of ['account_number', 'ifsc_code']) {
      r.sap_master_snapshot[field] = 'OLD123';
      r.current_sap_snapshot[field] = 'OLD123';
      r.vendor_submitted_data[field] = 'NEW456';
      r.reconciliation_decisions[field] = { decision: 'accept_vendor' };
      expect(compareField(r, field).resolved).toBe(false);
      r.reconciliation_decisions[field].status = 'pending_second_review';
      expect(compareField(r, field).resolved).toBe(false);
      r.reconciliation_decisions[field].status = 'confirmed';
      expect(compareField(r, field).resolved).toBe(true);
    }
  });
  test('retired clarification fields do not block reviews, but terminal records cannot reconcile', () => {
    const r = base();
    for (const field of FIELDS) r.reconciliation_decisions[field] = { decision: 'retain_sap' };
    expect(reconciliationReadiness(r).ready).toBe(true);
    r.clarification_fields = ['pan']; expect(compareField(r, 'pan').result).not.toBe('clarification_requested');
    expect(reconciliationReadiness(r).ready).toBe(true);
    r.clarification_fields = []; r.status = 'completed'; expect(reconciliationReadiness(r).ready).toBe(false);
  });
  test('reads shared-form values and their KYC verification payloads', () => {
    const r = base();
    r.vendor_submitted_data = {
      organization: { legalName: 'TEST BROK', tradeName: 'BROK' },
      statutory: { pan: 'ABCDE1234F', gstin: '36ABCDE1234F1Z5', msmeNumber: 'UDYAM-TS-01-1234567' },
      bank: { accountNumber: '1234567890', ifscCode: 'HDFC0000001' },
    };
    r.kyc_api_results.pan = { verified: true, input: { pan: 'ABCDE1234F', name: 'TEST BROK' } };
    r.kyc_api_results.bank = { verified: true, input: { accountNumber: '1234567890', ifscCode: 'HDFC0000001' } };
    expect(sourceValue(r.vendor_submitted_data, 'legal_name')).toBe('TEST BROK');
    expect(sourceValue(r.vendor_submitted_data, 'pan')).toBe('ABCDE1234F');
    expect(sourceValue(r.vendor_submitted_data, 'account_number')).toBe('1234567890');
    expect(kycValue(r, 'pan')).toEqual({ verified: true, value: 'ABCDE1234F' });
    expect(kycValue(r, 'ifsc_code')).toEqual({ verified: true, value: 'HDFC0000001' });
  });
  test('masks bank data, including short values', () => {
    expect(displayValue('account_number', '0012345678')).toBe('••••5678');
    expect(displayValue('ifsc_code', 'AB')).toBe('••••');
    expect(displayValue('pan', null)).toBe('—');
  });
});

describe('Simple Existing Vendor review statuses', () => {
  const verifiedRecord = () => ({ ...base(), vendor_submitted_data: { statutory: { pan: 'ABCDE1234F', isGstRegistered: false, isMsmeRegistered: false }, bank: { accountNumber: '0012345678', ifscCode: 'HDFC0000001' } }, kyc_api_results: { pan: { verified: true, input: { pan: 'ABCDE1234F' } }, bank: { verified: true, input: { account: '0012345678', ifsc: 'HDFC0000001' } } } });
  test('matching applicable saved evidence verifies without GST/MSME when explicitly unregistered', () => {
    expect(verificationStatus(verifiedRecord())).toBe('Verified');
  });
  test('missing, unsuccessful or changed evidence stays pending even after acknowledgement', () => {
    const r = verifiedRecord(); r.acknowledged_at = '2026-12-29T14:00:00Z';
    r.kyc_api_results.pan.verified = false; expect(verificationStatus(r)).toBe('Pending');
    r.kyc_api_results.pan.verified = true; r.kyc_api_results.bank.input.account = 'DIFFERENT'; expect(verificationStatus(r)).toBe('Pending');
    expect(verificationStatus(base())).toBe('Pending');
  });
  test('registered GST and MSME require their own matching evidence', () => {
    const r = verifiedRecord(); r.vendor_submitted_data.statutory.isGstRegistered = true; r.vendor_submitted_data.statutory.gstin = '36ABCDE1234F1Z5';
    expect(verificationStatus(r)).toBe('Pending');
    r.kyc_api_results.gst = { verified: true, input: { gstin: '36ABCDE1234F1Z5' } }; expect(verificationStatus(r)).toBe('Verified');
    r.vendor_submitted_data.statutory.isMsmeRegistered = true; r.vendor_submitted_data.statutory.msmeNumber = 'UDYAM-TS-01-1234567'; expect(verificationStatus(r)).toBe('Pending');
    r.kyc_api_results.msme = { verified: true, input: { udyamNumber: 'UDYAM-TS-01-1234567' } }; expect(verificationStatus(r)).toBe('Verified');
  });
  test('international data does not invent verification without a stored evidence contract', () => {
    const r = verifiedRecord(); r.vendor_submitted_data.vendorType = 'international'; expect(verificationStatus(r)).toBe('Pending');
  });
  test('DMS sync requires confirmed identity/version, not an aggregate success count', () => {
    const doc = { id: 'file', file_path: 'record/file.pdf', uploaded_at: '2026-12-29T10:00:00Z' };
    const aggregate = { action: 'dms_sync_completed', created_at: '2026-12-29T11:00:00Z', details: { document_count: 1 } };
    expect(documentSyncStatus(doc, [aggregate])).toBe('Pending');
    const event = { ...aggregate, details: { documents: [{ id: 'file', file_path: 'record/file.pdf', success: true }] } };
    expect(documentSyncStatus(doc, [event])).toBe('Synced');
    expect(documentSyncStatus({ ...doc, file_path: 'record/replacement.pdf' }, [event])).toBe('Pending');
    expect(documentSyncStatus({ ...doc, uploaded_at: '2026-12-29T12:00:00Z' }, [event])).toBe('Pending');
    event.details.documents[0].success = false; expect(documentSyncStatus(doc, [event])).toBe('Pending');
  });
});

describe('Nineteen-field acknowledgement and completion', () => {
  test('requires every comparison and additional field before Vendor Data is verified', () => {
    const r = base();
    expect(REVIEW_FIELDS).toHaveLength(19);
    expect(acknowledgedFieldCount(r)).toBe(0);
    r.acknowledged_at = '2026-12-29T14:00:00Z';
    expect(dataVerificationStatus(r)).toBe('Pending');
    expect(allFieldsAcknowledged(r)).toBe(false);
    r.field_acknowledgements = Object.fromEntries(REVIEW_FIELDS.map(field => [field, { field, comparison: 'Missing Data', remark: `Reviewed ${field}`, acknowledged_by: 'reviewer', acknowledged_by_name: 'Reviewer', acknowledged_at: '2026-12-29T13:00:00Z', review_identity: 'same' }]));
    expect(acknowledgedFieldCount(r)).toBe(19);
    expect(allFieldsAcknowledged(r)).toBe(true);
    expect(dataVerificationStatus(r)).toBe('Verified');
    expect(overallReviewStatus(r)).toBe('Pending DMS');
    r.dms_synced_at = '2026-12-29T15:00:00Z';
    expect(overallReviewStatus(r)).toBe('Completed');
  });
  test('additional contact, address and classification values use the same comparison rules', () => {
    const r = base();
    r.current_sap_snapshot = { email: 'VENDOR@EXAMPLE.COM', address: '1 Main Road', material_group: ['A', 'B'], city: 'Hyderabad' };
    r.vendor_submitted_data = { address: { registeredEmail: 'vendor@example.com', registeredAddress: '1 Main Road', registeredCity: 'Hyderabad' }, organization: { materialGroupVendor: ['A', 'B'] } };
    expect(reviewComparison(r, 'email')).toBe('Matched');
    expect(reviewComparison(r, 'address')).toBe('Matched');
    expect(reviewComparison(r, 'city')).toBe('Matched');
    expect(reviewComparison(r, 'material_group')).toBe('Matched');
    expect(reviewComparison(r, 'phone')).toBe('Missing Data');
    r.current_sap_snapshot.city = 'Secunderabad';
    expect(reviewComparison(r, 'city')).toBe('Different');
  });
  test('historical completed records remain completed without inventing new field receipts', () => {
    const r = base(); r.status = 'completed'; r.dms_synced_at = '2026-12-29T15:00:00Z';
    expect(dataVerificationStatus(r)).toBe('Verified');
    expect(overallReviewStatus(r)).toBe('Completed');
    expect(acknowledgedFieldCount(r)).toBe(0);
  });
});


describe('Inline saved KYC name display', () => {
  test('Legal Name uses GST business name, not the PAN personal name', () => {
    const r = base(); r.kyc_api_results = { gst: { verified: true, data: { legal_name: 'Business' } }, pan: { verified: true, data: { name: 'Person' } } };
    expect(kycValue(r, 'legal_name').value).toBe('Business');
    expect(savedKycDisplay(r, 'pan_holder_name').value).toBe('Person');
  });
  test('MSME Yes displays the enterprise name', () => {
    const r = base(); r.vendor_submitted_data.statutory = { isMsmeRegistered: true, msmeEnterpriseName: 'Enterprise' };
    expect(msmeNameApplicable(r)).toBe(true); expect(submittedReviewName(r, 'msme_entity_name')).toBe('Enterprise');
  });
  test('MSME No suppresses stale names and never reports a verified match', () => {
    const r = base(); r.vendor_submitted_data.statutory = { isMsmeRegistered: false, msmeEnterpriseName: 'Stale' };
    r.kyc_api_results.msme = { verified: true, data: { name: 'Stale' } };
    expect(submittedReviewName(r, 'msme_entity_name')).toBe(''); expect(savedKycDisplay(r, 'msme_entity_name').value).toBe('');
    expect(savedKycDisplay(r, 'msme_entity_name').status).toBe('Not Applicable');
  });
  test('bank request holder name is not presented as returned evidence', () => {
    const r = base(); r.kyc_api_results.bank = { verified: true, input: { name: 'Input Name' } };
    expect(savedKycDisplay(r, 'account_holder_name').value).toBe(''); expect(savedKycDisplay(r, 'account_holder_name').status).toBe('Pending');
  });
  test('bank evidence holder name is displayed independently of the submitted name', () => {
    const r = base(); r.vendor_submitted_data.bank = { accountHolderName: 'Submitted' }; r.kyc_api_results.bank = { verified: true, data: { account_holder_name: 'Returned' } };
    expect(savedKycDisplay(r, 'account_holder_name').value).toBe('Returned'); expect(savedKycDisplay(r, 'account_holder_name').comparison).toBe('Different');
  });
  test('form-derived snapshots do not imply an independently verified API response', () => {
    const r = base(); r.vendor_submitted_data = { formFormat: 'vendor_registration_v1', organization: { legalName: 'Business' } }; r.kyc_api_results.gst = { verified: true, data: { legal_name: 'Business' } };
    expect(savedKycDisplay(r, 'legal_name').status).toBe('Pending'); expect(savedKycDisplay(r, 'legal_name').origin).toBe('Form-derived snapshot');
    expect(REVIEW_FIELDS.length).toBe(19);
  });
});


describe('Reconciliation Queue route and progress', () => {
  const reviewed = () => ({ ...base(), acknowledged_at: '2026-12-29T12:00:00Z', field_acknowledgements: Object.fromEntries(REVIEW_FIELDS.map(field => [field, { acknowledged_at: '2026-12-29T12:00:00Z' }])) });
  test('approval route is separate from review progress for both routes', () => {
    for (const [mode, label] of [['direct_reconciliation', 'Direct To Reconciliation'], ['standard_approval', 'Standard Approval']]) {
      const r = { ...base(), approval_mode: mode };
      expect(approvalRouteLabel(r)).toBe(label);
      expect(reconciliationQueueStatus(r)).toBe('Pending Vendor Data');
      expect(inReconciliationQueue(r)).toBe(true);
    }
  });
  test('completed Vendor Data remains queued until DMS is confirmed', () => {
    const r = reviewed();
    expect(reconciliationQueueStatus(r)).toBe('Pending Vendor DMS Sync');
    expect(inReconciliationQueue(r)).toBe(true);
  });
  test('both completed facts remove the record from queue but retain completed summary', () => {
    const r = { ...reviewed(), dms_synced_at: '2026-12-29T13:00:00Z' };
    expect(reconciliationQueueStatus(r)).toBe('Completed');
    expect(inReconciliationQueue(r)).toBe(false);
    expect(overallReviewStatus(r)).toBe('Completed');
  });
  test('DMS alone or partial field review never removes a pending record', () => {
    const r = { ...base(), dms_synced_at: '2026-12-29T13:00:00Z', acknowledged_at: '2026-12-29T12:00:00Z' };
    expect(reconciliationQueueStatus(r)).toBe('Pending Vendor Data');
    expect(inReconciliationQueue(r)).toBe(true);
  });
});


describe('DMS eligibility after data acknowledgement', () => {
  const reviewed = () => ({ ...base(), updated_at: '2026-12-30T00:00:00Z', acknowledged_at: '2026-12-29T12:00:00Z', field_acknowledgements: Object.fromEntries(REVIEW_FIELDS.map(field => [field, { acknowledged_at: '2026-12-29T12:00:00Z' }])) });
  test('verified reconciliation records unlock DMS without an extra status transition', () => {
    for (const status of ['reconciliation_pending', 'under_review', 'reconciled', 'synced_to_sap']) expect(canSyncVendorDms({ ...reviewed(), status })).toBe(true);
  });
  test('all field receipts and overall acknowledgement are still required', () => {
    const r = reviewed(); r.acknowledged_at = null; expect(canSyncVendorDms(r)).toBe(false);
    r.acknowledged_at = '2026-12-29T12:00:00Z'; delete r.field_acknowledgements.pan; expect(canSyncVendorDms(r)).toBe(false);
  });
  test('approval, clarification, terminal records and missing versions remain blocked', () => {
    for (const status of ['in_approval', 'clarification_pending', 'draft', 'rejected', 'cancelled', 'completed']) expect(canSyncVendorDms({ ...reviewed(), status })).toBe(false);
    expect(canSyncVendorDms({ ...reviewed(), updated_at: null })).toBe(false);
  });
});

test('SAP reference stays blank before Compare without falling back to the submission reference', () => {
  expect(sapComparisonReference({...base(), reference_number: 'E00002', existing_vendor_ref_number: 'E00002'})).toBe('');
});
test('SAP reference displays the saved comparison ID while submission reference remains separate', () => {
  const r = {...base(), reference_number:'E00002', existing_vendor_ref_number:'E00002',current_sap_snapshot:{sap_reference_number:'20260717002'}};
  expect(sapComparisonReference(r)).toBe('20260717002');
  expect(r.existing_vendor_ref_number).toBe('E00002');
  expect(sapComparisonReference({...r,current_sap_snapshot:{},sap_reference_number:'20260717002'})).toBe('20260717002');
});
