# Show KYC Values Directly in the Existing Vendor Comparison Table

## What you asked

You asked whether the submitted value and the KYC value are the same. For reference **20261216003**, the saved submitted and KYC snapshot values agree on the populated fields. This does not independently confirm the original provider response:

| Field | Vendor Submitted | Saved KYC Details | Same? |
| --- | --- | --- | --- |
| Legal Name | Sri Krishna Harsha Hydraulics | Sri Krishna Harsha Hydraulics (GST) | Yes |
| Trade Name | SRI KRISHNA HARSHA HYDRAULICS | SRI KRISHNA HARSHA HYDRAULICS (GST) | Yes |
| GSTIN | 37BOWPK7801Q1ZW | 37BOWPK7801Q1ZW (GST) | Yes |
| PAN | BOWPK7801Q | BOWPK7801Q (PAN) | Yes |
| PAN Holder Name | KOTA SRINIVAS | KOTA SRINIVAS (PAN) | Yes |
| MSME Number | not filled | not filled | Both empty |
| Account Number / IFSC | filled | same value (Bank) | Yes |

The only mismatch was on screen: the popup showed **KOTA SRINIVAS** under Legal Name because the code reads the PAN holder's personal name for that field instead of the GST business name. That name belongs to the PAN check, not to the Legal Name comparison.

This plan fixes that source selection and puts the values in the table so you can see them without opening a popup. Submitted and returned values are separate sources and can differ. For this vendor the populated fields match; MSME is empty and its check was skipped, not Verified.

## Changes

### 1. Read each KYC value from the right source

Each field now takes its KYC value from the verification that actually covers it:

| Field | KYC source |
| --- | --- |
| Legal Name | GST business name |
| Trade Name | GST trade name |
| GSTIN | GST |
| PAN | PAN number |
| MSME Number | MSME / Udyam |
| Account Number, IFSC Code | Bank |

The PAN holder's personal name is no longer used for Legal Name. Show a separate **PAN Holder Name** display row, not a note under PAN Number:

| Field | Current SAP | Vendor Submitted Details | Saved KYC Details |
| --- | --- | --- | --- |
| PAN Holder Name | — (not present in the saved SAP snapshot) | KOTA SRINIVAS | KOTA SRINIVAS · PAN |

Read submitted PAN Holder Name from the saved registration and the saved holder-name evidence from the PAN section, clearly identifying snapshot versus independently retained provider response. Show the same-value result between those two names without claiming a SAP match. Do not substitute SAP Legal Name when the SAP holder name is absent. This extra display row does not add a twentieth required acknowledgement or invalidate saved nineteen-field reviews.

### 2. Add MSME Entity Name and Account Holder Name

- Add **MSME Entity Name** as a separate display row, reading the saved submitted enterprise name and the saved MSME evidence independently.
- **Account Holder Name** already appears in Contact, Address & Classification. Move its existing row into the main comparison table and add its saved bank evidence there; do not duplicate it or change its existing acknowledgement identity.
- When the saved submitted registration says **MSME Yes**, show MSME Entity Name and its saved evidence independently. Missing names show a dash rather than borrowing Legal Name.
- When it says **MSME No**, show **—** for the submitted MSME Entity Name and its KYC name, with **MSME: No** as a neutral label. Do not display stale saved enterprise names or a Verified/Matched badge for this inapplicable name. Preserve an actual saved SAP value in Current SAP if one exists, without claiming an applicable comparison.
- For reference 20261216003, MSME registration is No, so the MSME Entity Name display follows that rule even though a historical enterprise name is saved. This only changes display, not stored data or existing MSME Number acknowledgement rules.
- The submitted Account Holder Name is **SRI KRISHNA HARSHA HYDRAULICS**. The saved bank evidence contains this name only in its request input, not its response data. Show **No saved bank-returned holder name** rather than calling that input a returned or verified name.
- Show an actual SAP name only when the saved SAP response contains that distinct field. Missing SAP names stay a dash; never borrow Legal Name.
- PAN Holder Name and MSME Entity Name are added display rows only. The Account Holder Name row retains its existing acknowledgement requirement. Total required acknowledgements stays nineteen.

### 3. Show saved KYC details in the table, remove the popup

The field table keeps its six columns, with the eye button replaced by the actual value:

```text
Field | Current SAP | Vendor Submitted Details | Comparison | Saved KYC Details | Acknowledgement
```

The KYC column shows:
- the saved evidence value (or a dash when there is none), identifying response data versus request input or form-derived snapshot; never describe request inputs as API-returned values
- a small source tag: GST, PAN, Bank or MSME
- a Verified / Pending badge only when the saved evidence supports it, with Not Applicable for explicitly skipped checks; a saved input or matching copied value alone is not proof of verification

The existing submission serializer builds KYC snapshots from registration fields. Therefore, matching saved values must not be presented as independent proof of what the provider returned. Preserve existing review/completion rules while making this evidence limitation visible.

The Legal Name row must clearly preserve both values requested by the owner:

| Field | Current SAP (saved comparison response) | Vendor Submitted Details | Comparison | Saved KYC Details |
| --- | --- | --- | --- | --- |
| Legal Name | Sri Krishna Harsha Hydraulics | Sri Krishna Harsha Hydraulics | Matched | Sri Krishna Harsha Hydraulics · GST |

Use the saved current SAP comparison response for Current SAP and the saved submitted registration for Vendor Submitted Details. Never copy one source into the other or replace either with the PAN holder name. Viewing the saved preview does not call SAP again.

A one-line explanation sits above the table: Comparison is Current SAP against Vendor Submitted; Saved KYC Details identifies saved evidence and its origin, not a fresh verification.

The "Saved KYC Evidence" popup is removed.

### 4. Review rules stay exactly as they are

- All nineteen fields still need acknowledgement.
- Matched fields still auto-record the reviewer; Different or Missing Data still needs your remark.
- The clarification lock still disables acknowledgement while a record awaits vendor clarification.
- Vendor Data Verified and Completed after DMS sync are unchanged.
- Contact, Address & Classification rows keep no inferred KYC value. Account Holder Name moves to the main table with its existing acknowledgement intact.
- Acknowledged rows keep their light green background.

### 5. Action-specific colors and rich gradient headers

Limit the visual changes to Existing Vendor Reconciliation, its comparison/saved-preview screens, and All Existing Vendor. Keep the compact layout and existing labels, tooltips and navigation behavior.

Replace the blanket blue-to-green treatment on every button with colors that communicate the action:

| Action | Treatment |
| --- | --- |
| View / Preview | Blue |
| Compare | Indigo |
| Comments | Teal |
| Acknowledge | Green / emerald gradient |
| DMS Sync | Blue-to-teal gradient |
| Download | Teal |
| Refresh, Back, pagination | Quiet neutral/outlined, with a clear active-page accent |
| Destructive actions, if shown | Red, not a success gradient |
| Disabled actions | Muted neutral, visibly disabled; never look completed |

Use subtle tinted backgrounds with colored icons for utility actions, and stronger gradients for primary review/send actions. Preserve named tooltips and keyboard focus; color never replaces the action name or status text.

Give table-containing card headers a compact deep-blue-to-teal gradient with readable white titles/counts. Use a coordinated pale blue-to-teal treatment on table column headers, retaining dark readable text. Keep table rows white, with the existing light-green acknowledged rows distinct from the header colors. Do not increase spacing or introduce unnecessary scrolling.

## Technical details

- `src/lib/existingVendorReconciliation.ts` — `kycValue` gains a per-field source map (GST for Legal Name, Trade Name and GSTIN; PAN for PAN; MSME for MSME Number; Bank for account fields) and returns the source label alongside the value. A separate display helper exposes submitted and returned PAN Holder Name without extending the nineteen-field acknowledgement set.
- `src/pages/ExistingVendorReconciliation.tsx` — the KYC cell renders value, source tag and badge; the evidence dialog and its trigger are removed.
- `src/pages/AllExistingVendors.tsx`, `src/components/existing-vendor/CompactActionButton.tsx`, and the scoped Existing Vendor section in `src/index.css` — explicit action color variants and header styles instead of the blanket button gradient. Leave the portal-wide button styles unchanged.
- Use a separate display-only MSME applicability helper from saved registration state; do not modify submission, authorization or acknowledgement/completion rules.
- No database migration, no edge function change, no permission or storage change. Saved data is untouched; only which saved value is displayed changes.

## Checks

- Unit tests assert Legal Name reads the GST business name rather than the PAN holder name, Trade Name reads the GST trade name, and PAN / GSTIN / MSME / bank fields still read their own sources.
- Check the separate PAN Holder Name row shows submitted and PAN-returned names independently, handles absent SAP holder names honestly, and leaves acknowledgement requirements unchanged.
- Check MSME Entity Name with registered, skipped and missing evidence cases; bank holder name with response data, input-only and missing data cases; moving Account Holder Name preserves its acknowledgement and does not duplicate the row.
- Add a focused test: MSME Yes displays the saved enterprise name; MSME No suppresses the saved name and shows a dash/MSME No, even when a stale name is stored. Neither case fabricates KYC verification.
- Existing review-rule tests still pass: nineteen-field gate, remark requirement, clarification lock, DMS gating.
- Browser check on the comparison screen: KYC column shows value plus source tag for every row, no popup trigger remains, acknowledged rows still turn light green, and the Acknowledge button behaves the same.
- Browser checks cover distinct action colors, readable gradient card/table headers, tooltip/focus and disabled states, compact desktop/mobile layouts, and unchanged styling outside these Existing Vendor screens.
- Final build check.
