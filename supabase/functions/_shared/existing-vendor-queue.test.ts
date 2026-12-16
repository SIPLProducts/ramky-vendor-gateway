import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { existingQueueDisplay, mergeExistingComments } from "./existing-vendor-queue.ts";

Deno.test("maps domestic queue fields and inviting buyer", () => {
  const record = { vendor_submitted_data: { organization: { registeredCity: "Hyderabad", registeredState: "Telangana" }, statutory: { gstin: "36ABCDE1234F1Z5" } } };
  assertEquals(existingQueueDisplay(record, "Ramky Infrastructure Ltd", { id: "buyer", full_name: "Test Buyer", email: "buyer@example.com" }), {
    buyer_company: "Ramky Infrastructure Ltd",
    invited_by_name: "Test Buyer",
    invited_by_email: "buyer@example.com",
    gstin: "36ABCDE1234F1Z5",
    location: "Hyderabad, Telangana",
  });
});

Deno.test("maps international location and SAP GST fallback without exposing form data", () => {
  const record = {
    vendor_submitted_data: { international: { company: { city: "Dubai", country: "UAE" } }, bank: { accountNumber: "secret" } },
    current_sap_snapshot: { gstin: "GST123" },
  };
  const display = existingQueueDisplay(record, null, null);
  assertEquals(display.location, "Dubai, UAE");
  assertEquals(display.gstin, "GST123");
  assertEquals(display.buyer_company, null);
  assertEquals(Object.keys(display).includes("vendor_submitted_data"), false);
});

Deno.test("combines and sorts existing-vendor comments without event details", () => {
  const rows = mergeExistingComments(
    [{ id: "a", stage: "BUYER", level_number: 1, status: "approved", comments: "Buyer approved", acted_by: "buyer", acted_at: "2026-12-16T10:00:00Z" }],
    [
      { id: "duplicate", stage: "BUYER", action: "approved", comments: "Buyer approved", acted_by: "buyer", created_at: "2026-12-16T10:00:01Z", details: { private: true } },
      { id: "submission", action: "submitted", comments: "Ready for review", acted_by: "vendor", created_at: "2026-12-16T09:00:00Z", details: { account_number: "secret" } },
      { id: "reconcile", action: "reconciled", comments: "Comparison complete", acted_by: "sap", created_at: "2026-12-16T11:00:00Z" },
    ],
    [{ id: "buyer", full_name: "Buyer One" }, { id: "vendor", email: "vendor@example.com" }, { id: "sap", full_name: "SAP Reviewer" }],
  );
  assertEquals(rows.length, 3);
  assertEquals(rows[0].comments, "Comparison complete");
  assertEquals(rows[0].stage, "RECONCILIATION");
  assertEquals(rows[1].acted_by_name, "Buyer One");
  assertEquals(rows[2].acted_by_name, "vendor@example.com");
  assertEquals(Object.keys(rows[2]).includes("details"), false);
});
