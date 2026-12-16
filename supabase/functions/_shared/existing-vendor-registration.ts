export const EXISTING_REGISTRATION_FORM_FORMAT = "vendor_registration_v1";

export const EXISTING_DOCUMENT_TYPES = new Set([
  "pan", "gst", "msme", "bank",
  "gst_certificate", "gst_self_declaration", "pan_card", "msme_certificate",
  "msme_self_declaration", "cancelled_cheque", "cancelled_cheque_2",
  "financial_docs", "dealership_certificate", "registration_copy", "swift_iban_details",
]);

export function isFullRegistrationData(data: any): boolean {
  return data?.formFormat === EXISTING_REGISTRATION_FORM_FORMAT || !!data?.organization;
}

export function existingIdentityFields(revalidation: any) {
  return {
    existing_vendor_code: String(revalidation.sap_vendor_code || revalidation.existing_vendor_code || "").trim(),
    existing_vendor_name: String(revalidation.vendor_name || revalidation.existing_vendor_name || "").trim() || null,
  };
}

function passed(results: any, key: string): boolean {
  const value = results?.[key];
  return value === true || value?.verified === true || value?.status === "passed" || value?.status === "verified" || value?.verificationStatus === "passed";
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function declarationAccepted(data: any, body: any): boolean {
  return body.declarationAccepted === true || data?.declarationAccepted === true ||
    (data?.declaration?.selfDeclared === true && data?.declaration?.termsAccepted === true);
}

function domesticSubmissionError(data: any, results: any, documents: Set<string>): string | null {
  const organization = data.organization || {};
  const address = data.address || {};
  const statutory = data.statutory || {};
  if (!text(organization.legalName) || !text(organization.industryType) || !text(organization.organizationType)) {
    return "Complete the required Organization Profile fields before submission.";
  }
  if (text(address.registeredAddress).length < 5 || !text(address.registeredCity) || !text(address.registeredState) || !/^\d{6}$/.test(text(address.registeredPincode))) {
    return "Complete the required registered address fields before submission.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(address.registeredEmail)) || !/^\d{10}$/.test(text(address.registeredContact1))) {
    return "Complete the required registered email and 10-digit contact number before submission.";
  }
  if (!passed(results, "pan") || !documents.has("pan_card")) return "Verified PAN details and a current PAN document are required before submission.";
  if (statutory.isGstRegistered === true) {
    if (!passed(results, "gst") || !documents.has("gst_certificate")) return "Verified GST details and a current GST certificate are required before submission.";
  } else if (!documents.has("gst_self_declaration")) {
    return "Upload the GST self-declaration before submission.";
  }
  if (statutory.isMsmeRegistered === true) {
    if (!passed(results, "msme") || !documents.has("msme_certificate")) return "Verified MSME/Udyam details and a current certificate are required before submission.";
  } else if (!documents.has("msme_self_declaration")) {
    return "Upload the MSME/Udyam self-declaration before submission.";
  }
  if (!passed(results, "bank") || !documents.has("cancelled_cheque")) return "Verified Bank details and a current cancelled cheque are required before submission.";
  return null;
}

function internationalSubmissionError(data: any): string | null {
  const company = data.international?.company || {};
  const classification = data.international?.classification || {};
  if (!text(company.companyName) || !text(company.country) || !text(company.addressLine1 || company.companyAddress)) {
    return "Complete the required international company details before submission.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(company.email1)) || !text(company.contact1)) {
    return "Complete the international company email and contact details before submission.";
  }
  if (!Array.isArray(classification.materialGroupVendor) || classification.materialGroupVendor.length === 0) {
    return "Select at least one Material Group before submission.";
  }
  return null;
}

export function existingSubmissionError(data: any, results: any, body: any, documents: Set<string>): string | null {
  if (!declarationAccepted(data, body)) return "Please accept the declaration before submission.";
  if (!isFullRegistrationData(data)) {
    if (!passed(results, "pan") || !passed(results, "gst") || !passed(results, "bank")) return "PAN, GST and Bank verification must pass before submission.";
    const msmeDeclared = data?.msme?.registered === false || data?.isMsmeRegistered === false;
    if (!passed(results, "msme") && !msmeDeclared) return "Verify MSME/Udyam or declare Not Registered before submission.";
    if (!documents.has("pan") || !documents.has("gst") || !documents.has("bank")) return "Current PAN, GST and Bank documents are required before submission.";
    return null;
  }
  return data.vendorType === "international" ? internationalSubmissionError(data) : domesticSubmissionError(data, results, documents);
}

const ALWAYS_ALLOWED_PATHS = new Set([
  "formFormat", "vendorSubmitComments", "declaration", "declaration.selfDeclared", "declaration.termsAccepted",
  "kycClearSections", "kycFailureMessages",
]);

const CLARIFICATION_PATHS: Record<string, string[]> = {
  pan: ["pan", "statutory.pan", "statutory.panHolderName", "statutory.panStatus", "statutory.panAadhaarLinked", "statutory.panComprehensiveVerifiedAt"],
  gst: ["gst", "statutory.gstin", "statutory.gstStatus", "statutory.gstFilingStatus", "statutory.isGstRegistered", "statutory.gstDeclarationReason"],
  gstin: ["gst", "gst.gstin", "statutory.gstin"],
  msme: ["msme", "statutory.isMsmeRegistered", "statutory.msmeNumber", "statutory.msmeCategory", "statutory.msmeEnterpriseName", "statutory.msmeMajorActivity", "statutory.msmeClassificationYear", "statutory.msmeDeclarationReason", "isMsmeRegistered"],
  msme_number: ["msme", "msme.msme", "statutory.msmeNumber"],
  bank: ["bank", "statutory.bank", "bank.accountNumber", "bank.confirmAccountNumber", "bank.ifscCode", "bank.bankName", "bank.branchName", "bank.accountHolderName", "bank.accountType", "bank.bankAddress"],
  account_number: ["bank.account", "bank.accountNumber", "bank.confirmAccountNumber"],
  ifsc_code: ["bank.ifsc", "bank.ifscCode"],
  legal_name: ["legal_name", "legalName", "organization.legalName", "pan.name", "gst.name", "statutory.panHolderName"],
  trade_name: ["trade_name", "tradeName", "organization.tradeName", "gst.trade_name"],
};

function allowedPath(path: string, allowed: Set<string>): boolean {
  if (!path) return false;
  if (ALWAYS_ALLOWED_PATHS.has(path)) return true;
  for (const prefix of allowed) {
    if (path === prefix || path.startsWith(`${prefix}.`)) return true;
  }
  return false;
}

function assertAllowedChanges(previous: any, next: any, allowed: Set<string>, path = ""): void {
  if (allowedPath(path, allowed)) return;
  const previousObject = previous && typeof previous === "object" && !Array.isArray(previous);
  const nextObject = next && typeof next === "object" && !Array.isArray(next);
  if (previousObject || nextObject) {
    const keys = new Set([...Object.keys(previous || {}), ...Object.keys(next || {})]);
    for (const key of keys) assertAllowedChanges(previous?.[key], next?.[key], allowed, path ? `${path}.${key}` : key);
    return;
  }
  if (JSON.stringify(previous ?? null) !== JSON.stringify(next ?? null)) {
    throw new Error(`The ${path || "requested"} field was not reopened for clarification.`);
  }
}

export function assertRegistrationClarificationScope(revalidation: any, nextData: any): void {
  if (revalidation.status !== "clarification_pending") return;
  const previous = revalidation.vendor_submitted_data || {};
  if (!isFullRegistrationData(previous) || !isFullRegistrationData(nextData)) {
    const clarificationSections: Record<string, string[]> = {
      pan: ["pan", "legal_name"], gst: ["gst", "gstin", "legal_name", "trade_name"],
      msme: ["msme", "msme_number", "legal_name"], bank: ["bank", "account_number", "ifsc_code", "legal_name"],
    };
    const fields = revalidation.clarification_fields || [];
    for (const section of ["pan", "gst", "msme", "bank"]) {
      const allowed = fields.includes(section) || (clarificationSections[section] || []).some((field) => fields.includes(field));
      if (!allowed && JSON.stringify(previous[section] ?? {}) !== JSON.stringify(nextData?.[section] ?? {})) {
        throw new Error(`The ${section.toUpperCase()} section was not reopened for clarification.`);
      }
    }
    return;
  }
  const allowed = new Set<string>();
  for (const field of revalidation.clarification_fields || []) {
    for (const path of CLARIFICATION_PATHS[field] || [field]) allowed.add(path);
  }
  assertAllowedChanges(previous, nextData, allowed);
}

export function documentClarificationSection(documentType: string): string {
  if (["pan", "pan_card"].includes(documentType)) return "pan";
  if (["gst", "gst_certificate", "gst_self_declaration"].includes(documentType)) return "gst";
  if (["msme", "msme_certificate", "msme_self_declaration"].includes(documentType)) return "msme";
  if (["bank", "cancelled_cheque", "cancelled_cheque_2"].includes(documentType)) return "bank";
  return documentType;
}
