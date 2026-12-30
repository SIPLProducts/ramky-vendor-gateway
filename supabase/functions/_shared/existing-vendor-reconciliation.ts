export const RECONCILIATION_FIELDS = ["legal_name", "trade_name", "pan", "gstin", "msme_number", "account_number", "ifsc_code"] as const;
export type ReconciliationField = typeof RECONCILIATION_FIELDS[number];

// Only a live comparison captures this reference; invitation summaries do not.
export function withSapComparisonReference(record: any): Record<string, any> {
  const value = record?.raw?.idnum ?? record?.raw?.IDNUM;
  return { ...record, sap_reference_number: typeof value === 'string' || typeof value === 'number' ? String(value).trim() || null : null };
}

const PATHS: Record<ReconciliationField, string[][]> = {
  legal_name: [["legal_name"], ["legalName"], ["name"], ["organization", "legalName"], ["international", "company", "companyName"], ["gst", "name"], ["gst", "legalName"], ["pan", "name"], ["pan", "holderName"]],
  trade_name: [["trade_name"], ["tradeName"], ["organization", "tradeName"], ["gst", "trade_name"], ["gst", "tradeName"]],
  pan: [["pan"], ["statutory", "pan"], ["pan", "number"], ["pan", "pan"]],
  gstin: [["gstin"], ["statutory", "gstin"], ["gst", "gstin"]],
  msme_number: [["msme_number"], ["statutory", "msmeNumber"], ["udyamNumber"], ["msme", "msme"], ["msme", "udyamNumber"]],
  account_number: [["account_number"], ["accountNumber"], ["bank", "accountNumber"], ["international", "bank", "accountNumber"], ["bank", "account"]],
  ifsc_code: [["ifsc_code"], ["ifsc"], ["bank", "ifscCode"], ["international", "bank", "swiftCode"], ["bank", "ifsc"]],
};

export function normalizedValue(source: any, field: ReconciliationField): string {
  if (typeof source?.[field] === "string" || typeof source?.[field] === "number") return String(source[field]).trim().toUpperCase();
  for (const path of PATHS[field]) {
    let value = source;
    for (const key of path) value = value?.[key];
    if (value !== undefined && value !== null && typeof value !== "object" && String(value).trim()) return String(value).trim().toUpperCase();
  }
  return "";
}

export function unresolvedReconciliationFields(revalidation: any): ReconciliationField[] {
  const sap = revalidation.current_sap_snapshot || revalidation.sap_master_snapshot || {};
  const submitted = revalidation.vendor_submitted_data || {};
  const decisions = revalidation.reconciliation_decisions || {};
  return RECONCILIATION_FIELDS.filter((field) => {
    const differs = normalizedValue(sap, field) !== normalizedValue(submitted, field);
    if (!differs) return false;
    const decision = decisions[field];
    return !decision || decision.status !== "confirmed" || !["accept_vendor", "retain_sap"].includes(decision.decision);
  });
}

// A fresh comparison never discards confirmed review decisions unless their SAP values changed.
export function sapComparisonChanged(previous: any, current: any): boolean {
  return RECONCILIATION_FIELDS.some(field => normalizedValue(previous, field) !== normalizedValue(current, field));
}
