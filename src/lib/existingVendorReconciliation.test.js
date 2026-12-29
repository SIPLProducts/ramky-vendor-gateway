import { describe, expect, test } from 'bun:test';
import { FIELDS, normalize, displayValue, compareField, reconciliationReadiness, sourceValue, kycValue, valueComparison, fieldEvidence, eligibleDocumentIds, retainEligibleSelections } from './existingVendorReconciliation.ts';
const base = () => ({ id: 'one', status: 'under_review', sap_master_snapshot: {}, current_sap_snapshot: {}, vendor_submitted_data: {}, kyc_api_results: {}, reconciliation_decisions: {} });
describe('Existing Vendor Comparison', () => {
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
  test('clarification blocks stale decisions and terminal records cannot reconcile', () => {
    const r = base();
    for (const field of FIELDS) r.reconciliation_decisions[field] = { decision: 'retain_sap' };
    expect(reconciliationReadiness(r).ready).toBe(true);
    r.clarification_fields = ['pan']; expect(compareField(r, 'pan').result).toBe('clarification_requested');
    expect(reconciliationReadiness(r).ready).toBe(false);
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
