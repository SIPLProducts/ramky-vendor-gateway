import { existingVendorFormData } from '@/lib/existingVendorRegistration';
import type { ExistingDocument, RevalidationResponse } from '@/components/existing-vendor/revalidationApi';

export interface ExistingVendorReviewSummary {
  id: string;
  vendor_name?: string | null;
  existing_vendor_code?: string | null;
  existing_vendor_name?: string | null;
  sap_vendor_code?: string | null;
  bp_number?: string | null;
  reference_number?: string | null;
  existing_vendor_ref_number?: string | null;
  buyer_company?: string | null;
  invited_by_name?: string | null;
  invited_by_email?: string | null;
}

export interface ExistingVendorReviewDetail {
  revalidation: Record<string, any>;
  documents: ExistingDocument[];
  events?: Array<Record<string, any>>;
}

function verificationStatus(result: any, skipped = false) {
  if (skipped || result?.skipped === true) return 'skipped';
  if (result?.verified === true || result?.status === 'passed' || result?.status === 'verified') return 'passed';
  if (result?.status === 'failed' || result?.verified === false) return 'failed';
  return 'pending';
}

export function maskExistingBankValue(value: unknown): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  return text ? `••••${text.slice(-4)}` : '-';
}

/** Maps Process B's saved form into the model already rendered by VendorReviewDialog. */
export function existingVendorReviewModel(detail: ExistingVendorReviewDetail, summary: ExistingVendorReviewSummary) {
  const revalidation = detail.revalidation;
  const response: RevalidationResponse = {
    revalidation: revalidation as RevalidationResponse['revalidation'],
    invitation: { tenant_id: revalidation.tenant_id },
    documents: Array.isArray(detail.documents) ? detail.documents : [],
  };
  const form = existingVendorFormData(response);
  const submitted = revalidation.vendor_submitted_data ?? {};
  const results = revalidation.kyc_api_results ?? {};
  const international = form.vendorType === 'international' ? form.international : undefined;
  const company = international?.company;
  const intlBank = international?.bank;
  const classification = international?.classification;
  const address = form.address;
  const bank = form.bank;
  const statutory = form.statutory;

  return {
    id: revalidation.id,
    reference_number: summary.reference_number ?? revalidation.reference_number,
    existing_vendor_ref_number: summary.existing_vendor_ref_number ?? revalidation.existing_vendor_ref_number,
    existing_vendor_code: revalidation.existing_vendor_code || summary.existing_vendor_code || summary.sap_vendor_code || revalidation.sap_vendor_code,
    existing_vendor_name: revalidation.existing_vendor_name || summary.existing_vendor_name || summary.vendor_name || revalidation.vendor_name,
    legal_name: company?.companyName || form.organization.legalName || revalidation.existing_vendor_name || revalidation.vendor_name,
    trade_name: form.organization.tradeName,
    industry_type: form.organization.industryType,
    organization_type: form.organization.organizationType,
    ownership_type: form.organization.ownershipType,
    entity_type: statutory.entityType,
    pan: statutory.pan,
    pan_holder_name: statutory.panHolderName,
    pan_status: statutory.panStatus,
    pan_aadhaar_linked: statutory.panAadhaarLinked,
    gstin: statutory.gstin,
    gst_status: statutory.gstStatus,
    gst_registration_date: statutory.gstRegistrationDate,
    msme_number: statutory.msmeNumber,
    msme_category: statutory.msmeCategory,
    msme_major_activity: statutory.msmeMajorActivity,
    msme_classification_year: statutory.msmeClassificationYear,
    msme_enterprise_name: statutory.msmeEnterpriseName,
    bank_name: intlBank?.bankName || bank.bankName,
    bank_branch_name: intlBank?.bankBranch || bank.branchName,
    account_type: bank.accountType,
    account_number: intlBank?.accountNumber || bank.accountNumber,
    ifsc_code: intlBank?.swiftCode || bank.ifscCode,
    micr_code: bank.micrCode,
    account_holder_name: intlBank?.companyName || bank.accountHolderName,
    registered_address: company?.addressLine1 || company?.companyAddress || address.registeredAddress,
    registered_address_line2: company?.addressLine2 || address.registeredAddressLine2,
    registered_address_line3: company?.addressLine3 || address.registeredAddressLine3,
    registered_address_line4: company?.addressLine4 || address.registeredAddressLine4,
    registered_city: company?.city || address.registeredCity,
    registered_state: company?.region || address.registeredState,
    registered_pincode: company?.pincode || address.registeredPincode,
    registered_email: company?.email1 || address.registeredEmail,
    registered_email_2: company?.email2 || address.registeredEmail2,
    registered_contact_1: company?.contact1 || address.registeredContact1,
    registered_contact_2: company?.contact2 || address.registeredContact2,
    communication_address: !company && address.sameAsRegistered ? address.registeredAddress : undefined,
    communication_city: !company && address.sameAsRegistered ? address.registeredCity : undefined,
    communication_state: !company && address.sameAsRegistered ? address.registeredState : undefined,
    communication_pincode: !company && address.sameAsRegistered ? address.registeredPincode : undefined,
    material_group_vendors: classification?.materialGroupVendor ?? form.organization.materialGroupVendor,
    vendor_categories: classification?.vendorCategory ?? form.organization.vendorCategory,
    vendor_cashflow: submitted.vendorCashflow ?? submitted.vendor_cashflow ?? [],
    tier_category: submitted.tierCategory ?? submitted.tier_category ?? [],
    turnover_year1: form.financial.turnoverYear1,
    turnover_year2: form.financial.turnoverYear2,
    turnover_year3: form.financial.turnoverYear3,
    gst_verification_status: verificationStatus(results.gst, statutory.isGstRegistered === false),
    pan_verification_status: verificationStatus(results.pan),
    msme_verification_status: verificationStatus(results.msme, statutory.isMsmeRegistered === false),
    bank_verification_status: verificationStatus(results.bank),
    name_match_verification_status: verificationStatus(results.name_match),
    vendor_submit_comments: submitted.vendorSubmitComments || revalidation.submit_comments,
    submitted_at: revalidation.submitted_at,
    created_at: revalidation.created_at,
  };
}

export function existingVendorGstValidation(detail: ExistingVendorReviewDetail) {
  const result = detail.revalidation.kyc_api_results?.gst;
  if (!result) return null;
  const data = result.data ?? result.details ?? {};
  return {
    ...result,
    details: {
      ...data,
      filing_status: data.filing_status ?? result.filing_status ?? detail.revalidation.vendor_submitted_data?.statutory?.gstFilingStatus,
      filing_status_empty: data.filing_status_empty ?? result.filing_status_empty,
      filing_status_message: data.filing_status_message ?? result.filing_status_message,
    },
  };
}
