# Show KYC Values Directly in the Existing Vendor Comparison Table

## What you asked

You asked whether the submitted value and the KYC value are the same. For reference **20261216003** they are, on every field:

| Field | Vendor Submitted | KYC Returned | Same? |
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

| Field | Current SAP | Vendor Submitted Details | KYC Returned |
| --- | --- | --- | --- |
| PAN Holder Name | — (not present in the saved SAP snapshot) | KOTA SRINIVAS | KOTA SRINIVAS · PAN |

Read submitted PAN Holder Name from the saved registration and returned PAN Holder Name from the PAN response. Show the same-value result between those two names without claiming a SAP match. Do not substitute SAP Legal Name when the SAP holder name is absent. This extra display row does not add a twentieth required acknowledgement or invalidate saved nineteen-field reviews.

### 2. Show the KYC value in the table, remove the popup

The field table keeps its six columns, with the eye button replaced by the actual value:

```text
Field | Current SAP | Vendor Submitted Details | Comparison | KYC Returned | Acknowledgement
```

The KYC column shows:
- the value the verification returned (or a dash when there is none)
- a small source tag: GST, PAN, Bank or MSME
- the Verified / Pending badge, meaning the KYC value matches the submitted value

The Legal Name row must clearly preserve both values requested by the owner:

| Field | Current SAP (saved comparison response) | Vendor Submitted Details | Comparison | KYC Returned |
| --- | --- | --- | --- | --- |
| Legal Name | Sri Krishna Harsha Hydraulics | Sri Krishna Harsha Hydraulics | Matched | Sri Krishna Harsha Hydraulics · GST |

Use the saved current SAP comparison response for Current SAP and the saved submitted registration for Vendor Submitted Details. Never copy one source into the other or replace either with the PAN holder name. Viewing the saved preview does not call SAP again.

A one-line explanation sits above the table: Comparison is Current SAP against Vendor Submitted; KYC is the value returned by the verification source and whether it matches the submitted value.

The "Saved KYC Evidence" popup is removed.

### 3. Review rules stay exactly as they are

- All nineteen fields still need acknowledgement.
- Matched fields still auto-record the reviewer; Different or Missing Data still needs your remark.
- The clarification lock still disables acknowledgement while a record awaits vendor clarification.
- Vendor Data Verified and Completed after DMS sync are unchanged.
- Contact, Address & Classification rows keep no KYC value, as now.
- Acknowledged rows keep their light green background.

## Technical details

- `src/lib/existingVendorReconciliation.ts` — `kycValue` gains a per-field source map (GST for Legal Name, Trade Name and GSTIN; PAN for PAN; MSME for MSME Number; Bank for account fields) and returns the source label alongside the value. A separate display helper exposes submitted and returned PAN Holder Name without extending the nineteen-field acknowledgement set.
- `src/pages/ExistingVendorReconciliation.tsx` — the KYC cell renders value, source tag and badge; the evidence dialog and its trigger are removed.
- No database migration, no edge function change, no permission or storage change. Saved data is untouched; only which saved value is displayed changes.

## Checks

- Unit tests assert Legal Name reads the GST business name rather than the PAN holder name, Trade Name reads the GST trade name, and PAN / GSTIN / MSME / bank fields still read their own sources.
- Check the separate PAN Holder Name row shows submitted and PAN-returned names independently, handles absent SAP holder names honestly, and leaves acknowledgement requirements unchanged.
- Existing review-rule tests still pass: nineteen-field gate, remark requirement, clarification lock, DMS gating.
- Browser check on the comparison screen: KYC column shows value plus source tag for every row, no popup trigger remains, acknowledged rows still turn light green, and the Acknowledge button behaves the same.
- Final build check.
