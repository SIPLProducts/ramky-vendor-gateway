import { assert, assertEquals, assertThrows } from "jsr:@std/assert";
import {
  assertRegistrationClarificationScope,
  existingIdentityFields,
  existingSubmissionError,
} from "./existing-vendor-registration.ts";

const verified = { pan: { verified: true }, gst: { verified: true }, msme: { verified: true }, bank: { verified: true } };
const documents = new Set(["pan_card", "gst_certificate", "msme_certificate", "cancelled_cheque"]);

function validForm() {
  return {
    formFormat: "vendor_registration_v1",
    vendorType: "domestic",
    organization: { legalName: "TEST BROK", industryType: "Services", organizationType: "Private Limited" },
    address: {
      registeredAddress: "1 Market Road", registeredCity: "Hyderabad", registeredState: "Telangana",
      registeredPincode: "500001", registeredEmail: "vendor@example.com", registeredContact1: "9876543210",
    },
    statutory: { isGstRegistered: true, isMsmeRegistered: true },
    bank: {},
    declaration: { selfDeclared: true, termsAccepted: true },
  };
}

Deno.test("existing vendor identity uses the authoritative SAP code and name", () => {
  assertEquals(existingIdentityFields({ sap_vendor_code: "4027159", vendor_name: "TEST BROK" }), {
    existing_vendor_code: "4027159", existing_vendor_name: "TEST BROK",
  });
});

Deno.test("a complete shared domestic form passes server submission checks", () => {
  assertEquals(existingSubmissionError(validForm(), verified, {}, documents), null);
});

Deno.test("shared submission requires both declaration checkboxes", () => {
  const form = validForm();
  form.declaration.termsAccepted = false;
  assertEquals(existingSubmissionError(form, verified, {}, documents), "Please accept the declaration before submission.");
});

Deno.test("GST declaration branch requires its saved declaration document", () => {
  const form = validForm();
  form.statutory.isGstRegistered = false;
  assertEquals(existingSubmissionError(form, verified, {}, new Set(["pan_card", "msme_certificate", "cancelled_cheque"])), "Upload the GST self-declaration before submission.");
});

Deno.test("clarification rejects a legal-name change when only bank was reopened", () => {
  const previous = validForm();
  const next = validForm();
  next.organization.legalName = "CHANGED";
  assertThrows(() => assertRegistrationClarificationScope({
    status: "clarification_pending", clarification_fields: ["account_number"], vendor_submitted_data: previous,
  }, next), Error, "not reopened");
});

Deno.test("clarification permits a reopened bank account change", () => {
  const previous = validForm();
  const next = validForm();
  (next.bank as any).accountNumber = "1234567890";
  assertRegistrationClarificationScope({
    status: "clarification_pending", clarification_fields: ["account_number"], vendor_submitted_data: previous,
  }, next);
  assert(true);
});
