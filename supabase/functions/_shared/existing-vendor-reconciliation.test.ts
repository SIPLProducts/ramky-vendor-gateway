import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { normalizedValue, unresolvedReconciliationFields, sapComparisonChanged } from "./existing-vendor-reconciliation.ts";

Deno.test("normalizes nested submitted KYC values", () => {
  assertEquals(normalizedValue({ gst: { gstin: " 19anzph7427e1zg " } }, "gstin"), "19ANZPH7427E1ZG");
  assertEquals(normalizedValue({ bank: { accountNumber: "sblnstn15506" } }, "account_number"), "SBLNSTN15506");
});

Deno.test("matching fields do not block reconciliation", () => {
  assertEquals(unresolvedReconciliationFields({ current_sap_snapshot: { pan: "ABCDE1234F" }, vendor_submitted_data: { pan: { number: "abcde1234f" } } }), []);
});

Deno.test("portal-shaped nested values reconcile consistently with the screen", () => {
  const record = {
    current_sap_snapshot: { legal_name: "Agent Test Existing Vendor", trade_name: "Agent Test Trade", account_number: "SBLNSTN15506" },
    vendor_submitted_data: { gst: { name: "Agent Test Existing Vendor", trade_name: "Agent Test Trade" }, bank: { account: "SBLNSTN15506" } },
  };
  assertEquals(unresolvedReconciliationFields(record), []);
});

Deno.test("differences require confirmed decisions and bank maker-checker", () => {
  const base = { current_sap_snapshot: { account_number: "123456" }, vendor_submitted_data: { bank: { accountNumber: "789012" } } };
  assertEquals(unresolvedReconciliationFields(base), ["account_number"]);
  assertEquals(unresolvedReconciliationFields({ ...base, reconciliation_decisions: { account_number: { decision: "accept_vendor", status: "pending_second_review" } } }), ["account_number"]);
  assertEquals(unresolvedReconciliationFields({ ...base, reconciliation_decisions: { account_number: { decision: "accept_vendor", status: "confirmed" } } }), []);
});

Deno.test("fresh comparison preserves decisions when reviewed SAP values are unchanged", () => {
  assertEquals(sapComparisonChanged({ pan: "ABCDE1234F" }, { pan: "abcde1234f", email: "changed@example.test" }), false);
});
Deno.test("changed SAP comparison values require renewed decisions", () => {
  assertEquals(sapComparisonChanged({ account_number: "123456" }, { account_number: "789012" }), true);
});
