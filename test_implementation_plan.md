# Overhaul Safety Test Plan

## Purpose

Before the repository overhaul, build a minimum safety suite that proves the application still behaves correctly after large internal changes.

These tests should protect user-visible behavior and business-critical backend behavior. They should not depend on current component structure, file layout, CSS classes, or implementation details.

## Testing Principle

For an overhaul, prefer characterization tests:

- test what users and APIs do,
- avoid testing how current components are implemented,
- avoid snapshots,
- avoid tests coupled to `AdminConsole` internals,
- avoid broad React component tests for giant legacy components.

The test suite should let us confidently split files, move modules, rename internals, and extract hooks/components without constantly rewriting tests.

## Recommended Minimum Safety Suite

Build only this first:

1. 5 Playwright E2E tests.
2. 8-12 backend integration tests.
3. 10-20 unit tests for contracts and pure business logic.

This is enough to refactor aggressively without flying blind.

## Required Tooling

Use:

- Vitest for unit tests.
- Vitest + Fastify `inject()` for backend integration tests.
- Playwright for browser E2E tests.
- Dedicated Postgres test database for integration/E2E.

Avoid initially:

- React Testing Library for current large components.
- snapshot tests.
- CSS/class-based assertions.
- tests coupled to current folder boundaries.

## Prerequisites

### Runtime

- Node.js 20.x
- npm
- Postgres

### Test Database

Use a separate database:

```text
DATABASE_URL=postgres://cafepos:cafepos@localhost:5432/cafepos_test
```

Requirements:

- migrations can run against it,
- deterministic seed data can be inserted,
- mutable tables can be cleaned between tests,
- no test depends on execution order.

### Test Environment

Recommended `service/.env.test`:

```env
SERVICE_HOST="127.0.0.1"
SERVICE_PORT="4100"
FRONTEND_ORIGIN="http://localhost:3100"
DATABASE_URL="postgres://cafepos:cafepos@localhost:5432/cafepos_test"
DATABASE_SSL="false"
```

Recommended `app/.env.test`:

```env
BACKEND_SERVICE_URL="http://localhost:4100"
PRINT_TOKEN_SECRET="test-print-token-secret"
NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH=""
```

### Test Admin

Create a deterministic test admin:

```text
email: admin.test@cafepos.local
password: TestAdmin123!
role: admin
display name: Test Admin
```

This account must exist only in the test database.

## Layer 1: Browser E2E Tests

Use Playwright.

These are the highest-value tests for the overhaul because they validate real user behavior across the Next app, backend service, and database.

### E2E-1: Customer Table Order Flow

Flow:

- customer opens `/table/:tableId`,
- starts or resumes a session,
- selects menu item,
- places order,
- sees order history.

Assertions:

- table page loads,
- session creation succeeds,
- order submission succeeds,
- order appears in customer order history,
- order total/item name are visible.

### E2E-2: Admin Sees And Manages Customer Order

Flow:

- seed or create customer order,
- admin logs in,
- admin opens active sessions/admin console,
- admin sees customer order,
- admin changes status.

Assertions:

- admin login succeeds,
- order appears with table/customer/item,
- status change is reflected.

### E2E-3: Admin Creates Table Order

Flow:

- admin logs in,
- opens add order dialog,
- selects table order,
- adds menu item or custom item,
- creates order.

Assertions:

- order creation succeeds,
- order appears in active orders/table details,
- total is correct.

### E2E-4: Admin Creates And Closes Out Check

Flow:

- admin logs in,
- creates out-check order,
- sees out check in active service,
- closes out check with cash.

Assertions:

- out check is created,
- order is visible under out check,
- close succeeds,
- out check disappears from active service.

### E2E-5: Tab Transfer And Payment

Flow:

- create table session or out check with billable order,
- create/select tab,
- transfer service to tab,
- record tab payment.

Assertions:

- transfer succeeds,
- tab due increases by billable order total,
- payment reduces due,
- settled service no longer appears active.

## Layer 2: Backend Integration Tests

Use Vitest + Fastify `inject()` with the test database.

These tests should cover core business behavior faster and more precisely than browser E2E.

### Integration-1: Create Table Session

API:

- `POST /tables/:tableId/sessions`

Assertions:

- valid payload creates session,
- invalid payload returns 400,
- created session is persisted.

### Integration-2: Customer Places Table Order

API:

- `POST /orders/table`

Assertions:

- valid order creates order and order items,
- total cents are correct,
- invalid/empty item payload returns 400.

### Integration-3: Admin Overview Includes Active Order

API:

- `GET /admin/overview`

Assertions:

- active customer order appears,
- session appears,
- cancelled/archived records are handled according to current behavior.

### Integration-4: Admin Creates Table Order

API:

- `POST /admin/orders`

Assertions:

- table order succeeds,
- session is created if needed,
- order total is correct.

### Integration-5: Admin Creates Out Check Order

API:

- `POST /admin/orders`

Assertions:

- out-check order succeeds,
- out check is created,
- later order can be added to same out check.

### Integration-6: Admin Updates Order Status

API:

- `PATCH /admin/tables/:tableId/orders/:orderId`

Assertions:

- valid transition succeeds,
- invalid status returns 400,
- overview reflects changed status.

### Integration-7: Admin Decrements/Removes Order Item

API:

- `PATCH /admin/orders/:orderId/items/:itemId`

Assertions:

- decrement updates quantity and totals,
- remove deletes item,
- final-item removal follows current product behavior safely.

If current final-item behavior is unclear, stop and ask before locking it.

### Integration-8: Clear Table Session

API:

- `DELETE /admin/tables/:tableId/session`

Assertions:

- active session closes/archives,
- billable orders are settled/archived according to current behavior,
- table disappears from active service,
- cancelled orders are excluded from billable totals.

### Integration-9: Close Out Check

API:

- `POST /admin/out-checks/:outCheckId/close`

Assertions:

- close succeeds,
- out check disappears from active service,
- associated orders are settled/archived according to current behavior.

### Integration-10: Transfer Table Session To Tab

API:

- `POST /admin/tables/:tableId/session/:sessionId/transfer-to-tab`

Assertions:

- transfer succeeds,
- tab due increases by billable total,
- table session is no longer active,
- duplicate transfer is safe.

### Integration-11: Transfer Out Check To Tab

API:

- `POST /admin/out-checks/:outCheckId/transfer-to-tab`

Assertions:

- transfer succeeds,
- tab due increases by billable total,
- out check closes/disappears from active service,
- duplicate transfer is safe.

### Integration-12: Tab Payment

API:

- `POST /admin/tabs/:tabId/payments`

Assertions:

- payment reduces due,
- invalid/negative payment is rejected,
- tab detail shows payment history.

## Layer 3: Unit Tests

Use Vitest.

Keep unit tests focused on stable business logic and contracts, not current component internals.

### Contract Schema Tests

Target:

- `packages/backend-contract/src/schemas.ts`

Assertions:

- valid table session payload passes,
- invalid session payload fails,
- valid table order payload passes,
- empty order item list fails,
- valid tab transfer payload passes,
- invalid tab/payment payload fails,
- service error shape is stable.

### Receipt/KOT Logic Tests

Targets:

- `app/src/lib/receipt-print.ts`
- `app/src/lib/kot-print.ts`

Assertions:

- receipt totals are correct,
- discount amount/percentage are handled correctly,
- cancelled orders are excluded where expected,
- KOT payload includes item names, portions, quantities, notes,
- KOT excludes money fields if that is current intended behavior.

### Settlement And Admin Console Selector Tests

Target:

- `app/src/features/admin-console/lib/admin-console-selectors.ts`

Assertions:

- selected order item derivation handles normal, half, and full portions,
- custom item normalization removes invalid items,
- settlement summary excludes cancelled orders,
- tab sorting prioritizes matching phone,
- tab search filters by name and phone.

### Purchase Logic Tests

Target:

- `app/src/features/purchases/lib/purchase-draft.ts`

Assertions:

- price parsing handles empty, invalid, negative, comma, and decimal values,
- line total/unit price calculations are correct,
- draft creation chooses active vendor,
- formatted unit price label is correct.

## What Not To Test Before Overhaul

Do not prioritize:

- tests for `AdminConsole` internal state,
- tests for current component tree shape,
- CSS class assertions,
- snapshots,
- current file paths as behavior,
- detailed React component tests for legacy giant components,
- every UI branch in the admin console.

These tests would create friction during the overhaul instead of protecting behavior.

## Minimum Done Criteria Before Overhaul

Before starting the large repo overhaul, the following should pass:

```text
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
```

Minimum suite:

- 5 E2E tests listed above,
- 8-12 backend integration tests listed above,
- 10-20 unit tests across schemas, receipt/KOT, selectors, purchase logic.

## Implementation Order

1. Install/configure Vitest.
2. Add unit tests for contracts and extracted pure logic.
3. Add backend integration harness with test DB.
4. Add backend P0 integration tests.
5. Install/configure Playwright.
6. Add 5 E2E characterization tests.
7. Continue repo overhaul only after the safety suite is passing.

## Stop-And-Ask Conditions

Stop and ask only if:

- dependency installation requires approval,
- no Postgres test DB is available,
- Docker/Testcontainers approval is needed,
- a test would lock ambiguous product behavior,
- implementing the test requires changing production behavior.

Otherwise, proceed with best engineering judgment.
