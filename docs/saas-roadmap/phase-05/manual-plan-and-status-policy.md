# Phase 05: Manual Plan and Cafe Status Policy

This document completes Milestone 05A. It defines the first manual commercial policy for
paid pilots before schema, provisioning, support-console, or entitlement gates are implemented.

## Policy Goals

- Keep founder-led pilots controllable without automated billing.
- Make backend enforcement predictable and testable.
- Avoid surprise service interruptions for real cafes.
- Preserve tenant isolation and support-console separation from cafe memberships.
- Leave Razorpay, Stripe, self-service signup, and automated dunning to Phase 08.

## Status Definitions

| Status | Meaning | Intended owner |
| --- | --- | --- |
| `trialing` | Cafe is in an approved trial or pilot evaluation window. | Internal support operator |
| `active` | Cafe is approved for normal paid or founder-managed operation. | Internal support operator |
| `past_due` | Cafe needs commercial follow-up but should not lose day-to-day POS continuity immediately. | Internal support operator |
| `disabled` | Cafe is intentionally blocked from new operational activity. | Internal support operator |

The existing `setup` cafe status remains a pre-operational provisioning state. A `setup` cafe may
exist while the provisioning workflow is building settings, owner membership, menu, and tables,
but it should not be treated as a billable or operational status.

## Access Policy

| Capability | `setup` | `trialing` | `active` | `past_due` | `disabled` |
| --- | --- | --- | --- | --- | --- |
| Owner/admin sign in | Allowed for provisioning validation | Allowed | Allowed | Allowed | Allowed |
| Staff sign in | Blocked until activated | Allowed | Allowed | Allowed during manual grace | Blocked |
| View account/status page | Allowed | Allowed | Allowed | Allowed | Allowed |
| View historical cafe data | Support only until activated | Allowed | Allowed | Allowed | Owner/admin only |
| Create table sessions | Blocked | Allowed within limits | Allowed within limits | Allowed during manual grace | Blocked |
| Place guest/admin orders | Blocked | Allowed within limits | Allowed within limits | Allowed during manual grace | Blocked |
| Update order state | Blocked | Allowed | Allowed | Allowed during manual grace | Blocked |
| Create tables | Support/provisioning only | Allowed within limits | Allowed within limits | Owner/admin only within limits | Blocked |
| Create menu categories/items | Support/provisioning only | Allowed within limits | Allowed within limits | Owner/admin only within limits | Blocked |
| Invite staff | Support/provisioning only | Allowed within limits | Allowed within limits | Blocked | Blocked |
| Create purchases | Blocked | Allowed within limits | Allowed within limits | Allowed during manual grace | Blocked |
| Start exports | Blocked | Allowed within limits | Allowed within limits | Owner/admin only | Blocked unless support overrides |
| Support-console status changes | Allowed | Allowed | Allowed | Allowed | Allowed |

## Past-Due Grace Policy

Phase 05 uses a manual grace policy:

- `past_due` does not automatically block counter or guest ordering.
- Staff operations may continue while an internal operator follows up.
- Owner/admin users should see calm account-status messaging once the UI state exists.
- New staff invitations are blocked because they expand the account while it is commercially
  unresolved.
- Large or optional workflows, such as exports, should be owner/admin-only in `past_due`.

Automation that moves cafes from `past_due` to `disabled` belongs to Phase 08 billing workflows.

## Disabled Policy

`disabled` is a hard backend gate for new operational mutations:

- no new table sessions
- no new guest or admin orders
- no order status mutations
- no new tables, menu categories, or menu items
- no staff invites
- no purchases
- no routine exports

Owner/admin users may still authenticate and view a clear account/status path. Historical data can
remain readable to owners/admins unless a future legal or support policy says otherwise. Staff users
should not reach normal operations while the cafe is disabled.

## Enforcement Boundaries

The service owns enforcement. UI messaging can improve clarity, but it is never the security
boundary.

Phase 05 gates should be centralized behind an entitlement or license service with intention-
revealing checks, for example:

```ts
assertCafeCanCreateTable(context)
assertCafeCanInviteStaff(context)
assertCafeCanPlaceOrder(context)
assertCafeCanCreatePurchase(context)
assertCafeCanStartExport(context)
```

Repositories may count resources, but they should not decide commercial policy. Routes and domain
workflows should receive a resolved cafe context and call the entitlement service before making
state changes.

## Initial Manual Plans

The curated plan catalog lives in [Cafe Plan Catalog](cafe-plan-catalog.md). Start with small,
explicit plans that can be seeded and changed manually:

The commercial "orders" quota means monthly service sessions: one table session or one out-check
session created in the billing period. Extra submitted orders inside an existing session do not
consume another unit.

| Plan code | Purpose | Staff users | Active tables | Active menu categories | Active menu items | Monthly service sessions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `trial_starter` | Approved 14-day pilot evaluation | 5 | 20 | 12 | 80 | 100 |
| `starter` | Small paid cafes | 3 | 10 | 20 | 100 | 500 |
| `standard` | Busy and growing paid cafes | 10 | 30 | 50 | 300 | 2000 |
| `pro` | High-volume paid cafes with extra onboarding needs | 25 | 100 | 150 | 1000 | 5000 |
| `internal_demo` | Demo and test cafes | 8 | 30 | 16 | 120 | 500 |

Monthly service-session volume is a soft commercial limit in Milestone 05E unless product risk
requires a hard block. Staff, table, category, and menu item limits are hard mutation limits.

## Support Console Rules

Support-console permissions are separate from cafe memberships, matching the Phase 00 architecture
decision.

Minimum Phase 05 support operators can:

- list cafes and search by name, slug, or status
- view owner/admin users
- view plan and subscription status
- provision a cafe
- move a cafe between `trialing`, `active`, `past_due`, and `disabled`
- reactivate a disabled cafe

Subscription rows are immutable history entries. Support-console plan or status changes must insert a
new `cafe_subscriptions` row; the previous row is treated as ended at the newer row's `started_at`.
The current subscription is the newest row for the cafe.

Support users must not automatically receive cafe operational access. If a support user needs to
operate inside a cafe, they need an explicit cafe membership or a separately audited impersonation
workflow in a later phase.

## Milestone 05B Readiness

Milestone 05B can begin when the migration and seed design can represent:

- stable plan records with manual limits
- one current subscription/license status per cafe, derived from immutable subscription history
- cafe-specific entitlement overrides where needed
- development and demo cafe defaults
- an audit-friendly path for support-console status changes in a later phase
