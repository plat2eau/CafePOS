# Phase 05: Provisioning, Subscriptions, and Limits

## Goal

Support controlled paid pilots without manual database edits for every operational change. This
phase adds internal provisioning, manual subscription/license gates, and resource protection.

## Why This Phase Comes Before Broad Sales

Early revenue can be founder-led, but the product still needs basic commercial controls:

- create a cafe safely
- activate or disable a cafe
- create the owner
- seed starter menu/tables
- enforce a manual subscription state
- prevent one cafe from consuming too many shared resources

## Provisioning Model

Add an internal provisioning workflow that can:

- create cafe
- create or attach owner user
- create owner membership
- create default settings
- seed starter menu categories/items
- seed starter tables
- set subscription/license status
- activate/deactivate cafe

This can start as an internal support console or protected service endpoint. It does not need to
be self-service yet.

## Subscription and License Model

Suggested tables:

- `plans`
- `cafe_subscriptions`
- `cafe_entitlements`
- `cafe_usage_counters`

Suggested subscription statuses:

- `trialing`
- `active`
- `past_due`
- `disabled`

Suggested plan limits:

- staff users per cafe
- active tables per cafe
- active menu items/categories per cafe
- monthly service-session soft limits
- active live sessions/tickets
- WebSocket connections
- export/storage limits if file uploads are added later

Start manual. Billing automation belongs in Phase 08.

## Enforcement Design

Enforce limits in the backend at mutation boundaries:

- creating users
- creating tables
- creating menu items/categories
- creating orders
- opening live sessions/tickets
- starting exports

Prefer a small entitlement service over scattered ad hoc checks:

```ts
assertCafeCanCreateTable(context)
assertCafeCanInviteStaff(context)
assertCafeCanPlaceOrder(context)
```

The UI can show friendly warnings, but the service owns enforcement.

## Resource Protection

Add tenant-aware controls for:

- HTTP rate limits by cafe and user.
- Login rate limits by email/IP.
- WebSocket connection limits by cafe.
- Live ticket creation limits.
- Max active table sessions per cafe.
- Max open out checks per cafe if needed.
- Alerting when a cafe approaches unusual usage.

## Disabled and Past-Due Behavior

Recommended behavior:

- `trialing` and `active`: normal access within plan limits.
- `past_due`: allow owner/admin access to billing/status; staff operations may continue for a
  grace period if policy allows.
- `disabled`: block new operational mutations, allow owner to view account status, and show a
  clear support/contact path.

Do not silently fail POS actions. Cafes need clear, calm messaging.

## Internal Support Console Scope

Minimum useful support console:

- list cafes
- search by name/slug/status
- view owner/admin users
- view subscription status
- activate/deactivate cafe
- view last activity
- start provisioning workflow

Support console access should be separate from normal cafe memberships.

## Test Strategy

- Provisioning creates a complete cafe with owner, settings, menu, and tables.
- Disabled cafes cannot create new orders.
- Past-due behavior matches documented policy.
- Staff limit prevents extra staff invites.
- Table/menu limits prevent excess creation.
- Rate limiting is scoped per cafe/user and does not punish other cafes.
- Support users cannot access cafe operations unless explicitly granted.

## Medium-Reasoning Milestones

### Milestone 05A: Define Manual Plan and Cafe Status Policy

Goal:

- Decide what `trialing`, `active`, `past_due`, and `disabled` mean before coding gates.
- Artifact: [Manual Plan and Cafe Status Policy](phase-05/manual-plan-and-status-policy.md).

Stop when:

- Allowed and blocked actions are documented for each status.

Verify:

- Review the policy against real pilot operations.

### Milestone 05B: Add Subscription and Entitlement Tables

Goal:

- Store manual plan, subscription status, and basic limits.
- Artifacts:
  - `service/migrations/0013_subscription_entitlements.sql`
  - `service/seeds/0002_development_subscription_seed.sql`

Stop when:

- A cafe can have a plan/status/limit record.
- Default limits exist for development and demo cafes.

Verify:

- Migration and seed checks pass.

### Milestone 05C: Add Internal Cafe Provisioning Workflow

Goal:

- Create a cafe, owner membership, settings, default menu, and default tables without manual SQL.
- Artifact: `npm run db:provision-cafe -w service`.
- Operator notes: [Internal Provisioning Command](phase-05/provisioning-command.md).

Stop when:

- One command, endpoint, or support-console action can provision a complete pilot cafe.

Verify:

- Test provisioning from an empty database state.

### Milestone 05D: Enforce Cafe Status Gate

Goal:

- Block operational mutations for disabled cafes.
- Artifacts:
  - `service/src/domains/entitlements/service.ts`
  - `service/tests/integration/entitlement-status-gate.test.ts`
  - `tests/unit/entitlements.test.ts`

Stop when:

- Disabled cafes cannot create orders, sessions, tables, menu items, purchases, or staff invites.
- Owners still see a clear account/status path.

Verify:

- Tests cover disabled, active, and past-due behavior.

### Milestone 05E: Enforce Basic Plan Limits

Goal:

- Apply limits for staff, active tables, active menu items/categories, and service sessions.
- Artifacts:
  - `service/src/domains/entitlements/service.ts`
  - `service/migrations/0014_default_cafe_subscription.sql`
  - `service/migrations/0015_backfill_existing_cafe_subscriptions.sql`
  - `service/tests/integration/entitlement-status-gate.test.ts`

Stop when:

- Backend mutations reject limit overages with consistent errors.

Verify:

- Tests cover each limit at boundary and over-boundary values.

### Milestone 05F: Add Tenant-Aware Resource Limits

Goal:

- Protect shared infrastructure per cafe/user.
- Artifacts:
  - `service/src/domains/entitlements/rate-limit.ts`
  - `service/src/live/route-helpers.ts`
  - `service/src/live/hub.ts`
  - `service/src/live/tickets.ts`
  - `service/tests/integration/entitlement-status-gate.test.ts`
  - `tests/unit/entitlements.test.ts`
  - `tests/unit/live-hub-tenant-scope.test.ts`

Stop when:

- HTTP, live ticket, and WebSocket limits are scoped by cafe where applicable.

Verify:

- Tests or smoke checks prove one cafe's usage does not block another cafe.

### Milestone 05G: Minimal Support Console

Goal:

- Let an internal operator view and manage cafe status.
- Artifacts:
  - `SUPPORT_CONSOLE_KEY`
  - `service/src/domains/support-console/routes.ts`
  - `service/src/domains/support-console/repository.ts`
  - `service/tests/integration/support-console.test.ts`
  - [Minimal Support Console](phase-05/support-console.md)

Stop when:

- Support can list cafes, view owners/admins, see status, and activate/deactivate a cafe.

Verify:

- Support-console permissions are separate from cafe memberships.

## Success Criteria

- A new cafe can be provisioned without manual SQL.
- A cafe can be manually activated, marked past due, disabled, and reactivated.
- License state is enforced by backend workflows.
- Plan limits are enforced for at least staff, tables, menu items, and service sessions.
- Resource limits are tenant-aware.
- Support console can safely list and manage cafe status.
- Friendly UI states exist for disabled or limit-reached cases.
- `npm run typecheck`, `npm run lint`, and relevant tests pass.

## Risks

- Mixing support-console permissions with cafe memberships can create privilege leaks.
- Scattering entitlement checks across repositories can make limits inconsistent.
- Hard-blocking past-due cafes without a grace policy can create customer-support issues.
- Counters based only on cached state can allow race-condition overages.

## Out of Scope

- Razorpay or Stripe automation.
- Public self-service signup.
- Full customer success CRM.
- Native hardware wrappers.
