import type { VendorFormData } from '@/types/vendor';
import { initialFormData } from '@/lib/vendorRegistrationDefaults';
import type { ExistingDocument, RevalidationResponse } from '@/components/existing-vendor/revalidationApi';

export const EXISTING_REGISTRATION_FORM_FORMAT = 'vendor_registration_v1';

export type ExistingVendorFormData = VendorFormData & {
  customFieldValues?: Record<string, Record<string, unknown>>;
  vendorSubmitComments?: string;
  formFormat?: typeof EXISTING_REGISTRATION_FORM_FORMAT;
};

type PersistedDocumentFile = File & {
  __persistedDocument?: true;
  filePath?: string;
};

function emptyForm(): VendorFormData {
  return JSON.parse(JSON.stringify(initialFormData)) as VendorFormData;
}

function persistedFile(document?: ExistingDocument): PersistedDocumentFile | null {
  if (!document?.file_name) return null;
  return {
    name: document.file_name,
    size: Number(document.file_size || 0),
    type: document.mime_type || '',
    __persistedDocument: true,
    filePath: document.file_path,
  } as PersistedDocumentFile;
}

function documentsByType(response: RevalidationResponse): Map<string, ExistingDocument> {
  const result = new Map<string, ExistingDocument>();
  for (const document of response.documents ?? []) {
    if (document.is_current !== false) result.set(document.document_type, document);
  }
  return result;
}

function mergeFullForm(saved: ExistingVendorFormData): VendorFormData {
  const empty = emptyForm();
  return {
    ...empty,
    ...saved,
    organization: { ...empty.organization, ...(saved.organization ?? {}) },
    address: { ...empty.address, ...(saved.address ?? {}) },
    contact: { ...empty.contact, ...(saved.contact ?? {}) },
    statutory: { ...empty.statutory, ...(saved.statutory ?? {}) },
    bank: { ...empty.bank, ...(saved.bank ?? {}) },
    financial: { ...empty.financial, ...(saved.financial ?? {}) },
    infrastructure: { ...empty.infrastructure, ...(saved.infrastructure ?? {}) },
    qhse: { ...empty.qhse, ...(saved.qhse ?? {}) },
    declaration: { ...empty.declaration, ...(saved.declaration ?? {}) },
    international: saved.international
      ? { ...empty.international, ...saved.international }
      : empty.international,
  };
}

function legacyForm(response: RevalidationResponse): VendorFormData {
  const form = emptyForm();
  const data = response.revalidation.vendor_submitted_data ?? {};
  const pan = data.pan ?? {};
  const gst = data.gst ?? {};
  const msme = data.msme ?? {};
  const bank = data.bank ?? {};
  const legalName = gst.name ?? pan.name ?? response.revalidation.vendor_name ?? '';
  const msmeRegistered = data.isMsmeRegistered !== false;

  form.organization.buyerCompanyId = response.revalidation.tenant_id ?? response.invitation.tenant_id ?? '';
  form.organization.legalName = legalName;
  form.organization.tradeName = gst.trade_name ?? '';
  form.statutory.pan = pan.pan ?? '';
  form.statutory.panHolderName = pan.name ?? legalName;
  form.statutory.panStatus = response.revalidation.kyc_api_results?.pan?.data?.pan_status ?? null;
  form.statutory.panAadhaarLinked = response.revalidation.kyc_api_results?.pan?.data?.aadhaar_linked === true;
  form.statutory.gstin = gst.gstin ?? '';
  form.statutory.isGstRegistered = true;
  form.statutory.isMsmeRegistered = msmeRegistered;
  form.statutory.msmeNumber = msme.msme ?? '';
  form.statutory.msmeEnterpriseName = msme.name ?? legalName;
  form.bank.accountNumber = bank.account ?? '';
  form.bank.confirmAccountNumber = bank.account ?? '';
  form.bank.ifscCode = bank.ifsc ?? '';
  form.bank.accountHolderName = bank.name ?? legalName;
  form.bank.bankName = bank.bank_name ?? '';
  form.declaration.selfDeclared = data.declarationAccepted === true;
  form.declaration.termsAccepted = data.declarationAccepted === true;
  return form;
}

export function existingVendorFormData(response: RevalidationResponse): VendorFormData {
  const submitted = response.revalidation.vendor_submitted_data ?? {};
  const isFullForm = submitted.formFormat === EXISTING_REGISTRATION_FORM_FORMAT || !!submitted.organization;
  const form = isFullForm
    ? mergeFullForm(submitted as unknown as ExistingVendorFormData)
    : legacyForm(response);
  const documents = documentsByType(response);

  form.statutory.gstCertificateFile = persistedFile(documents.get('gst_certificate') ?? documents.get('gst'));
  form.statutory.gstSelfDeclarationFile = persistedFile(documents.get('gst_self_declaration'));
  form.statutory.panCardFile = persistedFile(documents.get('pan_card') ?? documents.get('pan'));
  form.statutory.msmeCertificateFile = persistedFile(documents.get('msme_certificate') ?? documents.get('msme'));
  form.statutory.msmeSelfDeclarationFile = persistedFile(documents.get('msme_self_declaration'));
  form.bank.cancelledChequeFile = persistedFile(documents.get('cancelled_cheque') ?? documents.get('bank'));
  form.bank.secondary = form.bank.secondary
    ? { ...form.bank.secondary, cancelledChequeFile: persistedFile(documents.get('cancelled_cheque_2')) }
    : undefined;
  form.financial.financialDocsFile = persistedFile(documents.get('financial_docs'));
  form.financial.dealershipCertificateFile = persistedFile(documents.get('dealership_certificate'));
  if (form.international) {
    form.international.documents = {
      ...form.international.documents,
      registrationCopyFile: persistedFile(documents.get('registration_copy')),
      swiftIbanFile: persistedFile(documents.get('swift_iban_details')),
    };
  }
  form.organization.buyerCompanyId = response.revalidation.tenant_id ?? response.invitation.tenant_id ?? form.organization.buyerCompanyId;
  return form;
}

function withoutFiles(value: unknown): unknown {
  if (value == null || typeof value !== 'object') return value;
  if (value instanceof File) return null;
  if (Array.isArray(value)) return value.map(withoutFiles);
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) result[key] = withoutFiles(nested);
  return result;
}

export function serializeExistingVendorForm(formData: ExistingVendorFormData): ExistingVendorFormData {
  return {
    ...(withoutFiles(formData) as ExistingVendorFormData),
    formFormat: EXISTING_REGISTRATION_FORM_FORMAT,
  };
}

export function existingVendorKycResults(formData: VendorFormData) {
  if (formData.vendorType === 'international') return {};
  return {
    pan: {
      verified: !!formData.statutory.pan,
      input: { pan: formData.statutory.pan, number: formData.statutory.pan, name: formData.statutory.panHolderName },
      data: {
        pan: formData.statutory.pan,
        number: formData.statutory.pan,
        name: formData.statutory.panHolderName,
        legal_name: formData.organization.legalName,
        pan_status: formData.statutory.panStatus,
        aadhaar_linked: formData.statutory.panAadhaarLinked === true,
        pan_comprehensive_verified_at: formData.statutory.panComprehensiveVerifiedAt,
      },
    },
    gst: {
      verified: formData.statutory.isGstRegistered ? !!formData.statutory.gstin : false,
      skipped: !formData.statutory.isGstRegistered,
      input: { gstin: formData.statutory.gstin, name: formData.organization.legalName, trade_name: formData.organization.tradeName },
      data: { gstin: formData.statutory.gstin, legal_name: formData.organization.legalName, trade_name: formData.organization.tradeName },
    },
    msme: {
      verified: formData.statutory.isMsmeRegistered ? !!formData.statutory.msmeNumber : false,
      skipped: !formData.statutory.isMsmeRegistered,
      input: { msme: formData.statutory.msmeNumber, udyamNumber: formData.statutory.msmeNumber, name: formData.statutory.msmeEnterpriseName },
      data: { msme: formData.statutory.msmeNumber, udyamNumber: formData.statutory.msmeNumber, name: formData.statutory.msmeEnterpriseName },
    },
    bank: {
      verified: !!(formData.bank.accountNumber && formData.bank.ifscCode),
      input: { account: formData.bank.accountNumber, accountNumber: formData.bank.accountNumber, ifsc: formData.bank.ifscCode, ifsc_code: formData.bank.ifscCode, name: formData.bank.accountHolderName },
      data: { account: formData.bank.accountNumber, accountNumber: formData.bank.accountNumber, ifsc: formData.bank.ifscCode, ifsc_code: formData.bank.ifscCode, bank_name: formData.bank.bankName },
    },
  };
}
