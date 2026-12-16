import { describe, expect, test } from 'bun:test';
import { existingVendorFormData, existingVendorKycResults, serializeExistingVendorForm } from './existingVendorRegistration';
import { initialFormData } from './vendorRegistrationDefaults';

function response(data) {
  return {
    revalidation: {
      id: '9b4b6f0e-62a4-4a68-a7e0-c9d9a52c0001', status: 'draft', tenant_id: 'tenant-1',
      sap_vendor_code: '4027159', vendor_name: 'TEST BROK',
      existing_vendor_code: '4027159', existing_vendor_name: 'TEST BROK',
      vendor_submitted_data: data,
    },
    invitation: { tenant_id: 'tenant-1' },
    documents: [],
  };
}

describe('existing vendor shared registration data', () => {
  test('hydrates the complete shared form and forces the invitation company', () => {
    const saved = {
      ...initialFormData,
      formFormat: 'vendor_registration_v1',
      organization: { ...initialFormData.organization, legalName: 'TEST BROK', buyerCompanyId: 'tampered-tenant' },
      statutory: { ...initialFormData.statutory, pan: 'ABCDE1234F' },
      customFieldValues: { additional: { registration_note: 'Saved' } },
    };
    const form = existingVendorFormData(response(saved));
    expect(form.organization.legalName).toBe('TEST BROK');
    expect(form.organization.buyerCompanyId).toBe('tenant-1');
    expect(form.statutory.pan).toBe('ABCDE1234F');
    expect(form.customFieldValues.additional.registration_note).toBe('Saved');
  });

  test('hydrates the legacy four-card draft into the shared form', () => {
    const form = existingVendorFormData(response({
      pan: { pan: 'ABCDE1234F', name: 'TEST BROK' },
      gst: { gstin: '36ABCDE1234F1Z5', name: 'TEST BROK', trade_name: 'BROK' },
      msme: { msme: 'UDYAM-TS-01-1234567', name: 'TEST BROK' },
      bank: { account: '1234567890', ifsc: 'HDFC0000001', name: 'TEST BROK', bank_name: 'HDFC' },
      declarationAccepted: true,
    }));
    expect(form.statutory.pan).toBe('ABCDE1234F');
    expect(form.statutory.gstin).toBe('36ABCDE1234F1Z5');
    expect(form.bank.accountNumber).toBe('1234567890');
    expect(form.declaration).toEqual({ selfDeclared: true, termsAccepted: true });
  });

  test('serializes the full form without browser File objects', () => {
    const file = new File(['pan'], 'pan.pdf', { type: 'application/pdf' });
    const form = {
      ...initialFormData,
      statutory: { ...initialFormData.statutory, panCardFile: file },
    };
    const serialized = serializeExistingVendorForm(form);
    expect(serialized.formFormat).toBe('vendor_registration_v1');
    expect(serialized.statutory.panCardFile).toBeNull();
    expect(JSON.stringify(serialized)).not.toContain('pan.pdf');
  });

  test('derives KYC status from accepted shared-form fields', () => {
    const form = {
      ...initialFormData,
      statutory: { ...initialFormData.statutory, pan: 'ABCDE1234F', gstin: '36ABCDE1234F1Z5', isGstRegistered: true, isMsmeRegistered: false },
      bank: { ...initialFormData.bank, accountNumber: '1234567890', ifscCode: 'HDFC0000001' },
    };
    const results = existingVendorKycResults(form);
    expect(results.pan.verified).toBe(true);
    expect(results.gst.verified).toBe(true);
    expect(results.msme.skipped).toBe(true);
    expect(results.bank.verified).toBe(true);
  });
});
