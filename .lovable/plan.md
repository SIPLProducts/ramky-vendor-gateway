# Fix: Finance 2 Approval list empty while Dashboard shows Jayavardhan's applications

## What is happening

- The request `{ stage: "FINANCE_2" }` is correct. The logged-in user is not in the body; the function reads it from the sign-in token sent in the request header, so Jayavardhan is identified correctly.
- The function returns `{"items":[]}` because of a company check added in the last fix (commit 68afa9d8). It keeps a vendor only when the vendor's company is exactly the company saved on the buyer's approval-matrix row.
- Each buyer has a single approval-matrix row tied to one company (for example Urmila devi → "IS-B Musterbank Deutschl."), but buyers register vendors under any of their many companies. So applications like Sarita (Urmila devi) are dropped from the list.
- The Dashboard uses a different rule: when a buyer has only one approval-matrix row, that row applies whatever the vendor's company is. That is why the Dashboard shows "Finance 2 (Jayavardhan Reddy)" while the approval page shows 0.
- Before 68afa9d8 there was no company check at all, which is why it worked earlier.
- The Approve/Reject action has the same strict check, so after the list is fixed Jayavardhan would be blocked from acting unless it is fixed too.

## Step 1 — Confirm in Production (read-only SQL)

Run this in the Production SQL editor to confirm the vendor companies differ from the matrix company:

```sql
select v.reference_number, v.trade_name, v.status,
       vt.name as vendor_company, ft.name as matrix_company,
       p.full_name as buyer, f.skip_finance_2
from vendors v
join vendor_approval_progress vap on vap.vendor_id = v.id
  and vap.stage = 'FINANCE_2' and vap.status = 'pending'
left join vendor_invitations vi on vi.id = v.invitation_id
join buyer_approval_flows f on f.buyer_user_id = coalesce(vi.created_by, v.user_id)
left join tenants vt on vt.id = v.tenant_id
left join tenants ft on ft.id = f.tenant_id
left join profiles p on p.id = f.buyer_user_id
order by v.reference_number desc;
```

Expected: rows for Sarita, Sundram Enterprises, Saeem Alam, etc. where vendor_company ≠ matrix_company.

## Step 2 — Use one shared routing rule everywhere

Make the approval list and the Approve/Reject action pick the buyer's approval-matrix row the same way the Dashboard does:

1. If the buyer has exactly one row → use it, whatever the vendor's company.
2. Else, if one row matches the vendor's company → use it.
3. Else, if no row matches and there is exactly one "all companies" row → use it.
4. Otherwise (ambiguous) → do not route.

Then the vendor appears for Jayavardhan only if that chosen row names him for Finance 2 and Finance 2 is not skipped. No approval settings, progress rows or database structure change.

## Step 3 — Tests

- Single matrix row with a different company → Finance 2 item is returned and Approve is allowed.
- Buyer with two company rows → only the matching company's approver gets it.
- Skipped Finance 2 → still excluded.
- Existing 160-record and error-handling tests keep passing.

## Step 4 — Deploy

- Deploy `list-pending-approvals-by-stage` and `process-approval-action` to the connected backend.
- Update `docs/FINANCE_APPROVAL_FIX.md` with the files to copy to self-hosted Production (both function folders plus `_shared/approval-routing.ts`); no frontend rebuild needed.

## Technical details

- `supabase/functions/_shared/approval-routing.ts`: add `selectBuyerFlow(flowsForBuyer, vendorTenantId)` implementing the rule above; keep `resolveApprovalBuyer`.
- `list-pending-approvals-by-stage/index.ts`: load all flows for the candidate buyers (not only rows where the user is assigned), choose one per vendor with `selectBuyerFlow`, then require `flow[userCol] === auth.userId && !flow[skipCol]`.
- `process-approval-action/index.ts` (line ~94): replace the `flowMatchesCompany` check with the same selection.
- `dashboard-approvers/index.ts`: switch to the shared helper so all three stay identical.
- AGENTS.md: record that queue, action and dashboard share one buyer-flow selection rule.
