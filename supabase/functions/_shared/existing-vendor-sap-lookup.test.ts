import { assertEquals, assertThrows } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  existingVendorRequestPayload,
  lookupSapVendorSummary,
  normalizeSapVendorRecord,
  selectSapVendorRecord,
} from "./existing-vendor.ts";

const summaryRow = {
  VEND_NAME: "TEST BROK",
  COMP_CODE: "4001",
  COMP_NAME: "Royaume Estates Pvt Ltd",
};

Deno.test("Existing Vendor Details sends the exact summary and detail flags", () => {
  assertEquals(existingVendorRequestPayload(" 4027159 ", "summary"), {
    VEND_CODE: "4027159",
    LINK_GET: "X",
    DETAIL_GET: "",
  });
  assertEquals(existingVendorRequestPayload("4027159", "detail"), {
    VEND_CODE: "4027159",
    LINK_GET: "",
    DETAIL_GET: "X",
  });
});

Deno.test("summary response fills vendor and company while retaining the entered code", () => {
  const record = normalizeSapVendorRecord(summaryRow, "4027159");
  assertEquals(record.sap_vendor_code, "4027159");
  assertEquals(record.vendor_name, "TEST BROK");
  assertEquals(record.company_code, "4001");
  assertEquals(record.company_name, "Royaume Estates Pvt Ltd");
});

Deno.test("lowercase detail response fields remain available to reconciliation", () => {
  const record = normalizeSapVendorRecord({
    bpartner: "0004027159",
    name1: "TEST BROK",
    bukrs: "4001",
    smtp_addr: "vendor@example.test",
    j_1ipanno: "ABCDE1234F",
    bank_acct: "1234567890",
    bank_key: "SBIN0001234",
    msme: "UDYAM-TEST",
  }, "4027159");
  assertEquals(record.sap_vendor_code, "4027159");
  assertEquals(record.bp_number, "0004027159");
  assertEquals(record.vendor_name, "TEST BROK");
  assertEquals(record.company_code, "4001");
  assertEquals(record.email, "vendor@example.test");
  assertEquals(record.pan, "ABCDE1234F");
  assertEquals(record.account_number, "1234567890");
  assertEquals(record.ifsc_code, "SBIN0001234");
  assertEquals(record.msme_number, "UDYAM-TEST");
});

Deno.test("company selection never picks an arbitrary row from multiple companies", () => {
  const records = [
    normalizeSapVendorRecord(summaryRow, "4027159"),
    normalizeSapVendorRecord({ ...summaryRow, COMP_CODE: "4002", COMP_NAME: "Second Company" }, "4027159"),
  ];
  assertEquals(selectSapVendorRecord(records, "4002").company_name, "Second Company");
  assertThrows(() => selectSapVendorRecord(records), Error, "multiple company records");
  assertThrows(() => selectSapVendorRecord(records, "9999"), Error, "company code 9999");
});

Deno.test("summary lookup uses Existing Vendor Details and sends the requested code", async () => {
  const config = {
    id: "config",
    base_url: "http://sap.test",
    endpoint_path: "/vendor/taxf4/help?sap-client=300",
    connection_mode: "direct",
    http_method: "POST",
    timeout_ms: 1000,
  };
  const admin = {
    from: (table: string) => {
      const query: any = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: table === "sap_api_configs" ? config : null, error: null }),
      };
      return query;
    },
  };
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedBody = "";
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    requestedUrl = String(input);
    requestedBody = String(init?.body || "");
    return new Response(JSON.stringify([summaryRow]), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await lookupSapVendorSummary(admin, "4027159");
    assertEquals(requestedUrl, "http://sap.test/vendor/taxf4/help?sap-client=300");
    assertEquals(JSON.parse(requestedBody), { VEND_CODE: "4027159", LINK_GET: "X", DETAIL_GET: "" });
    assertEquals(result.records[0].vendor_name, "TEST BROK");
    assertEquals(result.records[0].company_name, "Royaume Estates Pvt Ltd");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
