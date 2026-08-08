# Phase 03: Tenant-Scoped Domain Migration

## Goal

Move every business workflow behind tenant-scoped service logic. After this phase, Cafe A cannot
read or mutate Cafe B data through normal product endpoints.

## Core Design

Every domain repository function that reads or writes business data should accept a validated
cafe context or cafe ID from the auth/tenant layer.

Preferred shape:

```ts
export async function getAdminOverview(
  pool: pg.Pool,
  context: CafeRequestContext
) {
  // all SQL filters by context.cafeId
}
```

Avoid accepting `cafeId` from request bodies for admin routes. The cafe should come from the
authenticated request context.

## Migration Order

### 1. Menu and Tables

Start here because these reads are simple and high-traffic.

- `getMenuCategories`
- `getMenuItems`
- `getTables`
- config sync for menu/table data

Success marker:

- Cafe A and Cafe B can have different menus and tables.
- Guest and admin reads only show the selected cafe.

### 2. Guest Live Ordering

Migrate guest workflows after public tenant resolution exists.

- create/refresh table session
- restore table session
- place table order
- create service request
- table ordering page data

Success marker:

- Guest endpoints never resolve by `tableId` alone.
- Session restore requires matching cafe, table, and session.

### 3. Admin Operations

Migrate active operations next.

- overview
- create admin order
- update order status
- update order item
- clear table session
- service request resolution when present

Success marker:

- Admin console shows only current cafe sessions, orders, out checks, and service requests.
- Mutations fail with `not_found` or `forbidden` when IDs belong to another cafe.

### 4. Tabs and Out Checks

Migrate customer credit workflows.

- tab account list/detail
- create tab
- record payment
- transfer table session to tab
- transfer out check to tab
- close out check
- receipt tokens

Success marker:

- Same customer phone can exist in multiple cafes.
- Transfers cannot cross cafes.

### 5. Purchases

Migrate back-office purchasing.

- vendors
- purchase items
- purchases
- purchase lines
- creator attribution

Success marker:

- Vendor and purchase item data are cafe-local.
- Purchase exports and summaries include only the active cafe.

### 6. Reporting

Migrate dashboards and reporting after writes are safe.

- dashboard summaries
- sales trends
- rankings
- purchase summaries
- CSV exports in later phase

Success marker:

- All aggregations filter by cafe before grouping.
- Date filters remain timezone-aware for the cafe.

### 7. Live Events, Tickets, Caches, and Printing

Tenant scope must apply to real-time infrastructure too.

- Live hub rooms should include cafe ID.
- Admin overview cache should be keyed by cafe ID.
- Table live tickets should be cafe/table scoped.
- Print tokens should include cafe ID and resource identity.
- Broadcasts should never notify other cafes.

Success marker:

- Cafe A order changes do not refresh Cafe B admin screens.
- Print URLs cannot access receipts/KOTs for another cafe.

## Static Safety Checks

Add a simple audit command or script that flags risky SQL patterns:

- `from public.tables` without `cafe_id`
- `from public.menu_items` without `cafe_id`
- `from public.orders` without `cafe_id`
- `from public.table_sessions` without `cafe_id`
- `from public.tab_accounts` without `cafe_id`
- `from public.purchases` without `cafe_id`

This check does not replace tests, but it catches easy mistakes during review.

## Test Strategy

Create two cafes in integration tests:

- Cafe A owner/admin/staff.
- Cafe B owner/admin/staff.
- Similar table IDs, menu item IDs, customer phones, and order states.

Required isolation tests:

- Cafe A cannot read Cafe B menu.
- Cafe A cannot read Cafe B tables.
- Cafe A cannot restore Cafe B table session.
- Cafe A cannot mutate Cafe B order.
- Cafe A cannot transfer Cafe B session/out check to a tab.
- Cafe A cannot read Cafe B purchases.
- Cafe A cannot receive Cafe B live events.
- Staff cannot perform owner/admin-only mutations.

## Medium-Reasoning Milestones

### Milestone 03A: Build Two-Cafe Test Fixtures

Goal:

- Create reusable integration helpers for Cafe A and Cafe B.

Stop when:

- Tests can easily create users, memberships, tables, menu items, sessions, orders, tabs, and
  purchases for two cafes.

Verify:

- One fixture smoke test proves both cafes exist with overlapping business IDs.

### Milestone 03B: Tenant-Scope Menu and Tables

Goal:

- Filter menu and table reads by cafe context.

Stop when:

- Menu/table repository functions require cafe context.
- Config sync can target one cafe.

Verify:

- Cafe A cannot see Cafe B menu/tables.

### Milestone 03C: Tenant-Scope Guest Sessions

Goal:

- Make guest table session creation/restore cafe-aware.

Stop when:

- Guest session lookup uses cafe plus table plus session.
- Table ID alone cannot restore or modify a session.

Verify:

- Cross-cafe session restore and service request attempts fail.

### Milestone 03D: Tenant-Scope Guest Order Placement

Goal:

- Make order placement validate cafe-owned session, table, and menu items.

Stop when:

- Orders and items are inserted with cafe ownership.
- Menu item validation filters by cafe.

Verify:

- Cafe A guest cannot order Cafe B menu items or write into Cafe B sessions.

### Milestone 03E: Tenant-Scope Admin Overview

Goal:

- Make the active operations dashboard cafe-specific.

Stop when:

- Sessions, orders, out checks, service requests, and cache entries are keyed by cafe.

Verify:

- Cafe A admin overview never includes Cafe B rows.

### Milestone 03F: Tenant-Scope Admin Order Mutations

Goal:

- Protect order creation, status updates, item updates, and table session clearing.

Stop when:

- Each mutation verifies target ownership through cafe context.
- Broadcasts include cafe context.

Verify:

- Cafe A admin cannot mutate Cafe B orders or sessions.

### Milestone 03G: Tenant-Scope Tabs and Out Checks

Goal:

- Protect customer tabs, payments, transfers, and out-check closing.

Stop when:

- Tab uniqueness and transfers are cafe-local.
- Receipt tokens include cafe identity.

Verify:

- Cross-cafe transfers and tab reads fail.

### Milestone 03H: Tenant-Scope Purchases

Goal:

- Protect vendors, purchase items, purchases, and purchase lines.

Stop when:

- All purchase workflows filter by cafe.
- Creator attribution remains valid.

Verify:

- Cafe A cannot read or mutate Cafe B purchase data.

### Milestone 03I: Tenant-Scope Reporting, Live Events, and Print Tokens

Goal:

- Close non-obvious data-leak paths.

Stop when:

- Reports, live hub rooms, caches, live tickets, and print tokens include cafe identity.

Verify:

- Tests or smoke checks prove Cafe A does not receive Cafe B updates or print data.

## Success Criteria

- All service domain repositories accept tenant context for business data access.
- All business SQL queries filter by `cafe_id` or join through a tenant-scoped parent.
- Live broadcasts and caches are keyed by cafe.
- Print and live tickets include tenant identity.
- Integration tests prove read and mutation isolation across at least two cafes.
- Existing e2e flows pass with an explicit cafe context.
- `npm run typecheck` and `npm run lint` pass.

## Risks

- Aggregation/reporting queries can leak data if one join omits tenant filtering.
- Live caches are easy to overlook because they are outside normal SQL paths.
- Print token flows can become a data leak if tokens encode only order/session IDs.
- Cross-cafe bugs may appear as `not_found` instead of `forbidden`; choose responses deliberately
  so product behavior and security expectations are clear.

## Out of Scope

- Owner-facing menu/table/staff management UI.
- Subscription enforcement.
- Automated billing.
- Native hardware wrappers.
