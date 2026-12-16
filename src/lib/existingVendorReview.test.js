import { describe, expect, test } from 'bun:test';
import { existingVendorGstValidation, existingVendorReviewModel, maskExistingBankValue } from './existingVendorReview';
import { initialFormData } from './vendorRegistrationDefaults';

const summary = {
  id: 'revalidation-1', reference_number: '20261216001', buyer_company: 'Ramky Infrastructure Ltd',
  invited_by_name: 'Urmila Devi', invited_by_email: 'urmila@example.com', sap_vendor_code: '4027042',
};

function detail(data, results = {}) {
  return {
    revalidation: {
      id: 'revalidation-1', tenant_id: 'tenant-1', sap_vendor_code: '4027042', vendor_name: 'SAP NAME',
      existing_vendor_code: '4027042', existing_vendor_name: 'J.J.M.A Enterprise',
      vendor_submitted_data: data, kyc_api_results: results, submitted_at: '2026-12-16T10:00:00Z',
    },
    documents: [], events: [],
  };
}

describe('existing vendor shared View Details mapping', () => {
  test('maps the complete registration form and SAP identity into the existing review model', () => {
    const saved = {
      ...initialFormData,
      formFormat: 'vendor_registration_v1',
      organization: { ...initialFormData.organization, legalName: 'J.J.M.A Enterprise', tradeName: 'JJMA', materialGroupVendor: ['M01'] },
      statutory: { ...initialFormData.statutory, pan: 'AAWPT7039A', gstin: '12AWIPT7039A1ZP', gstFilingStatus: [{ return_type: 'GSTR3B' }] },
      bank: { ...initialFormData.bank, bankName: 'HDFC', accountNumber: '1234567890', ifscCode: 'HDFC0000001' },
      financial: { ...initialFormData.financial, turnoverYear1: '125' },
    };
    const model = existingVendorReviewModel(detail(saved, { pan: { verified: true }, bank: { verified: true } }), summary);
    expect(model.existing_vendor_code).toBe('4027042');
    expect(model.existing_vendor_name).toBe('J.J.M.A Enterprise');
    expect(model.reference_number).toBe('20261216001');
    expect(model.legal_name).toBe('J.J.M.A Enterprise');
    expect(model.bank_name).toBe('HDFC');
    expect(model.material_group_vendors).toEqual(['M01']);
    expect(model.turnover_year1).toBe('125');
    expect(model.pan_verification_status).toBe('passed');
    expect(model.bank_verification_status).toBe('passed');
  });

  test('hydrates legacy revalidation values for the same dialog', () => {
    const model = existingVendorReviewModel(detail({
      pan: { pan: 'ABCDE1234F', name: 'Legacy Vendor' },
      gst: { gstin: '36ABCDE1234F1Z5', name: 'Legacy Vendor', trade_name: 'Legacy Trade' },
      bank: { account: '9876543210', ifsc: 'SBIN0000001', bank_name: 'SBI' },
      declarationAccepted: true,
    }), summary);
    expect(model.legal_name).toBe('Legacy Vendor');
    expect(model.trade_name).toBe('Legacy Trade');
    expect(model.account_number).toBe('9876543210');
    expect(model.bank_name).toBe('SBI');
  });

  test('maps international company and bank fields without reading New Vendor records', () => {
    const saved = {
      ...initialFormData,
      formFormat: 'vendor_registration_v1', vendorType: 'international',
      international: {
        ...initialFormData.international,
        company: { ...initialFormData.international.company, companyName: 'International Vendor', city: 'Dubai', email1: 'vendor@example.com' },
        bank: { ...initialFormData.international.bank, bankName: 'Intl Bank', accountNumber: '55555555', swiftCode: 'INTLAEAD' },
      },
    };
    const model = existingVendorReviewModel(detail(saved), summary);
    expect(model.legal_name).toBe('International Vendor');
    expect(model.registered_city).toBe('Dubai');
    expect(model.bank_name).toBe('Intl Bank');
    expect(model.ifsc_code).toBe('INTLAEAD');
  });

  test('uses saved GST filing data without requiring a live provider call', () => {
    const filing = [{ return_type: 'GSTR3B', financial_year: '2026-27', tax_period: 'November' }];
    const validation = existingVendorGstValidation(detail({}, { gst: { verified: true, data: { filing_status: filing } } }));
    expect(validation.details.filing_status).toEqual(filing);
  });

  test('masks bank values while retaining only the final four characters', () => {
    expect(maskExistingBankValue('1234567890')).toBe('••••7890');
    expect(maskExistingBankValue('HDFC0000001')).toBe('••••0001');
    expect(maskExistingBankValue('')).toBe('-');
  });
});
