import { assertThrows, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { assertExplicitSapSuccess } from "./sap-success.ts";

Deno.test("SAP confirmation rejects empty and partial responses", () => {
  assertThrows(() => assertExplicitSapSuccess({}, "SAP update"));
  assertThrows(() => assertExplicitSapSuccess({ MESSAGES: [{ MSGTYP: "S" }, { MSGTYP: "E", MSG_TEXT: "Bank change failed" }] }, "SAP update"), Error, "Bank change failed");
});

Deno.test("SAP confirmation accepts only explicit success", () => {
  assertEquals(assertExplicitSapSuccess({ MESSAGES: [{ MSGTYP: "S", MSG_TEXT: "Vendor updated" }] }, "SAP update"), undefined);
  assertEquals(assertExplicitSapSuccess({ success: true }, "SAP update"), undefined);
});
