# Finance Dashboard and Approval Queue Fix

## Deployment to self-hosted Quality/Production

No database migration, approval-matrix change, or progress re-seeding is required.
Deploy the frontend from this revision using the existing deployment process (build the frontend and replace its served dist folder).
Deploy both functions together with their shared dependencies using the existing function deployment process:

- `supabase/functions/list-pending-approvals-by-stage/index.ts`
- `supabase/functions/process-approval-action/index.ts`
- `supabase/functions/_shared/batched-query.ts`
- `supabase/functions/_shared/approval-routing.ts`

Frontend changes:
- `src/hooks/useTenantContext.tsx`
- `src/pages/Dashboard.tsx`
- `src/lib/batchedQuery.ts`
- `src/hooks/usePendingApprovalsByStage.tsx`
- `src/components/approvals/StageApprovalView.tsx`

Keep other existing shared dependencies. Test files do not need deployment.

## What changes

Dashboard requests preserve authenticated vendor/company restrictions and selected date boundaries, but split UUID lists into at most 40 IDs per filter. Results are paginated, merged, deduplicated, and sorted before counts, exports, and table pagination. Role and routed-scope resolution finish before the dashboard starts querying.

Approval functions also make GET requests to the gateway internally. Their large progress/vendor filters previously could fail while the outer function still returned HTTP 200 and `items: []`, because lookup errors were ignored. The updated queue bounds these internal queries and returns lookup errors instead of false empty results.

Downstream queue candidates include records linked by vendor ID, saved invitation ID, and legacy buyer-created records. An actual invitation's buyer always wins over creator fallback. Non-skipped buyer/company routing and existing pending progress still govern queue visibility and actions. Missing progress is not fabricated, and historical approvals are not reset.

## Verify after Production deployment

Sign in as Jayavardhan, select 10-11-2026 through 10-12-2026, and confirm the Dashboard's vendor GETs return 200 with short filters, not 414. Confirm Finance 2 Approval's POST to `list-pending-approvals-by-stage` contains `{"stage":"FINANCE_2"}` and inspect its Response body. Existing eligible pending records should appear. If a lookup fails, the screen now displays the failure instead of claiming there are no applications.

The date filter uses the application Created Date, not approval-action date. October-only selection will not show December-created applications.

## Verification completed here

20 focused regression tests passed, including the actual queue handler with 160 pending records, creator fallback, company scoping, skipped stages, internal 414 failures, date ranges, bounded request filters, and pagination. The connected backend functions were deployed. Signed-in dashboard checks returned HTTP 200 with vendor requests below 2.1KB and no browser runtime errors, but the available account has only a draft and cannot demonstrate a populated Finance 2 queue. Sign-in as Jayavardhan was denied by workspace permissions; live Production account verification and self-hosted deployment remain required.

## Correction to earlier diagnosis

Local/connected records are not proof of Production skip flags or missing progress. A screenshot of HTTP 200 alone does not establish the response body. The emitting proxy layer of Production's 414 cannot be established without logs; it must not be assumed to be Kong. Nginx reload can apply buffer changes; a full restart is not inherently required. The bounded-query fix avoids dependence on oversized request acceptance across proxy layers without removing security filters.
