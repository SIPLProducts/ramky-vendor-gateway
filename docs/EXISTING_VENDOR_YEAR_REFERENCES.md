# Existing Vendor year references and approval queues

Existing Vendor first submission uses `E` + India-local submission year + a portal-wide sequence padded to at least five digits. The sequence never resets at year rollover. `E00001`–`E00003` issued in 2026 become `E202600001`–`E202600003`; older numeric references remain unchanged. Both saved submission-reference columns agree. The SAP `idnum` displayed after Compare remains separate.

## Self-hosted rollout
Deploy the updated frontend and both functions:
- `list-existing-vendor-approvals`
- `process-existing-vendor-approval`

Include shared `existing-vendor-approval-queue.ts` alongside the existing shared dependencies.

Canonical SQL is `drizzle/migrations/0021_existing_vendor_year_references.sql`. Both installer paths stage it as `20270101090000_existing_vendor_year_references.sql`, after the existing reference-copy and clarification-retirement migrations. Both runners use one transaction for this change: its table lock and temporary trigger changes require atomic execution. Do not execute the migration as individual statements, reset the reference sequence, or rename applied migrations.

Before rollout, back up according to the site's normal procedure and confirm all preceding Process B migrations exist. After rollout, inspect both reference columns, original submission/review timestamps and the sequence. Repeating this migration does not renumber expanded references or reset the sequence.

## Checks
Focused Bun tests cover queue classification, unauthorized access, lower response caps and rejected waiting actions. Isolated PostgreSQL tests cover 2026/2027 rollover, first submission, frozen references, suffix expansion, preserved legacy references, review/DMS evidence and concurrent allocation. Controlled signed-in Chromium checks use fictional queue responses and never submit real approvals or SAP requests.

Cloud conversion and function deployment are complete. Self-hosted Quality/Production rollout and real multi-user approval progression have not been performed here.
