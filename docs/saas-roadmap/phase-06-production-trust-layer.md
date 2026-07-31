# Phase 06: Production Trust Layer

## Goal

Make CafePOS reliable, supportable, observable, recoverable, and credible beyond friendly pilots.
This phase adds the trust layer expected from a serious SaaS product.

## Observability

Add structured visibility across frontend and backend:

- backend errors
- frontend errors
- failed API calls
- slow routes
- database query timing where useful
- WebSocket disconnects/reconnects
- failed print token creation
- failed receipt/KOT rendering

Every production log/event should include:

- request ID
- cafe ID when known
- user ID when authenticated
- route or workflow name
- status code or result
- elapsed time

Avoid logging secrets, tokens, passwords, full payment details, or unnecessary customer PII.

## Audit Logs

Add an append-only audit table for important admin/support actions.

Suggested fields:

- `id uuid primary key`
- `cafe_id uuid`
- `actor_user_id uuid`
- `actor_type text`
- `action text`
- `entity_type text`
- `entity_id text`
- `summary text`
- `metadata jsonb`
- `created_at timestamptz`

Audit actions:

- order status changes
- order item edits/removals
- table session close/transfer
- out check close/transfer
- tab payment recording
- staff invite/role/deactivation
- menu item price/availability changes
- cafe settings changes
- subscription status changes
- support-console activation/deactivation

## Reporting and Exports

Add tenant-scoped reports that owners can trust:

- daily sales
- item sales
- payment summaries when payment methods are tracked
- order export CSV
- purchase export CSV
- tab/outstanding export
- basic tax/GST report if product policy requires it

Report rules:

- Always filter by cafe before aggregation.
- Use cafe timezone for business-day boundaries.
- Keep exported CSV columns stable.
- Include generated timestamp and cafe identity.
- Avoid exporting data from disabled cafes unless policy allows owner read access.

## Backup and Recovery

Document and test:

- daily database backups
- backup retention policy
- restore procedure
- staging restore drill
- migration rollback/forward policy
- production migration checklist

Runbook:

- [Backup and Restore Runbook](phase-06/backup-and-restore-runbook.md)

Minimum production migration checklist:

- migration reviewed
- backup confirmed
- staging migration passed
- typecheck/lint/build passed
- tenant isolation tests passed
- rollback decision documented
- post-deploy smoke test completed

## Performance Hardening

Review tenant-scoped indexes for:

- active sessions by cafe
- active orders by cafe/status/date
- order items by order/cafe
- menu availability by cafe
- tab accounts by cafe/phone
- purchases by cafe/date
- reports by cafe/date
- audit logs by cafe/date

Run a slow-query review after tenant filters are added. Tenant filters should make most queries
faster, not slower, if indexes are correct.

Review notes:

- [Performance Review](phase-06/performance-review.md)

## Supportability

Enhance the support console from Phase 05:

- cafe details
- subscription status
- owner/admin contacts
- last activity
- recent errors by cafe
- recent audit events
- usage counters
- quick disable/reactivate actions with audit entries

Support console must never expose raw session tokens or password hashes.

## Test Strategy

- Audit log writes for representative mutations.
- Export tests prove tenant isolation.
- Report tests validate cafe timezone business-day handling.
- Monitoring integration smoke test.
- Backup restore drill documented and performed at least once before production pilots expand.
- Performance regression checks for heavy dashboard/report queries where practical.

## Medium-Reasoning Milestones

### Milestone 06A: Add Structured Request Context to Logs

Goal:

- Include request ID, cafe ID, user ID, route/workflow, status, and elapsed time where known.

Stop when:

- Backend logs can answer which cafe/user hit a failing workflow.

Verify:

- Run representative requests and inspect logs for context without secrets.

### Milestone 06B: Add Error Monitoring

Goal:

- Capture backend and frontend errors with useful context.

Stop when:

- Production errors can be grouped by route/workflow and cafe where safe.

Verify:

- Trigger a safe test error in staging and confirm it appears.

### Milestone 06C: Add Audit Log Infrastructure

Goal:

- Create append-only audit logging for important actions.

Stop when:

- Audit table and write helper exist.
- Metadata rules prevent secret or excessive PII logging.

Verify:

- Unit/integration test writes one audit event.

### Milestone 06D: Add Audit Events to Core Mutations

Goal:

- Record important order, staff, menu, settings, tab, purchase, and support actions.

Stop when:

- Representative high-risk mutations create readable audit events.

Verify:

- Tests assert audit records for selected mutations.

### Milestone 06E: Add Core Reports

Goal:

- Add daily sales and item sales reports.

Stop when:

- Reports filter by cafe and use cafe timezone for business-day boundaries.

Verify:

- Tests cover two cafes and timezone edge cases.

### Milestone 06F: Add CSV Exports

Goal:

- Export orders, purchases, and tabs/outstanding balances.

Stop when:

- CSV columns are stable and tenant-scoped.

Verify:

- Tests prove Cafe A exports never include Cafe B rows.

### Milestone 06G: Document and Test Backup Restore

Goal:

- Make backup and restore real, not theoretical.

Stop when:

- Backup schedule, retention, restore steps, and staging restore drill are documented.

Verify:

- Perform at least one restore drill before broad customer rollout.

### Milestone 06H: Tenant-Scoped Performance Pass

Goal:

- Review indexes and slow queries after tenant migration.

Stop when:

- High-traffic queries have tenant-first indexes and known slow routes are addressed.

Verify:

- Compare representative query timings before and after indexes where practical.

## Success Criteria

- Production errors and slow routes are visible with request/cafe context.
- Important mutations write audit log entries.
- Owners can export core reports without support intervention.
- Support can investigate a cafe without querying the database manually.
- Backups run on schedule and a restore drill has been completed.
- Tenant-scoped indexes exist for high-traffic queries.
- Dashboard/report queries remain within agreed performance thresholds.
- `npm run typecheck`, `npm run lint`, and relevant tests pass.

## Risks

- Audit logs can accidentally capture sensitive data if metadata is not curated.
- Reports can leak data if aggregation filters are applied after joins instead of before them.
- Backups that are never restored are unproven.
- Observability vendors can become noisy unless events are named consistently.

## Out of Scope

- Automated billing.
- Native app packaging.
- Multi-location analytics.
- Offline-first sync.
