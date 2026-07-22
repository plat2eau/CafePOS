# Repository Test Plan

## Purpose

CafePOS needs tests that protect the business-critical cafe workflows before the repository refactor continues aggressively.

The immediate objective is not 100% coverage. The objective is confidence around P0 flows:

- customer creates an order,
- admin sees the order,
- admin creates an order,
- admin clears/settles a table,
- admin closes/settles an out check,
- tab transfers and payments do not corrupt money/order state.

## Recommended Test Stack

### Unit And Service Tests: Vitest

Use Vitest for:

- pure utility tests,
- selector/helper tests,
- contract schema tests,
- backend service/repository behavior where dependencies can be controlled,
- frontend hook tests later if needed.

Why:

- Fast TypeScript-first test runner.
- Works well for both app and backend code.
- Low ceremony compared with Jest in this ESM/TypeScript monorepo.
- Good fit for extracted helpers like `admin-console-selectors.ts`, `purchase-draft.ts`, receipt/KOT builders, and business-day helpers.

Recommended packages:

```text
vitest
@vitest/coverage-v8
```

Optional later for React component tests:

```text
@testing-library/react
@testing-library/user-event
jsdom
```

Do not start with heavy component tests. The highest ROI is service/helper/business-flow coverage first.

### Backend HTTP Integration: Vitest + Fastify Inject

Use Fastify `app.inject()` tests for backend routes.

Why:

- Tests real Fastify routing, validation, auth hooks, status codes, and response shapes.
- Faster and less flaky than browser E2E.
- Avoids binding network ports.

Best targets:

- `POST /tables/:tableId/sessions`
- `POST /orders/table`
- `GET /admin/overview`
- `POST /admin/orders`
- `PATCH /admin/tables/:tableId/orders/:orderId`
- `PATCH /admin/orders/:orderId/items/:itemId`
- `DELETE /admin/tables/:tableId/session`
- `POST /admin/out-checks/:outCheckId/close`
- `POST /admin/out-checks/:outCheckId/transfer-to-tab`
- `POST /admin/tables/:tableId/session/:sessionId/transfer-to-tab`
- `POST /admin/tabs`
- `POST /admin/tabs/:tabId/payments`

### Database Integration: Postgres Test Database First, Testcontainers Later

Use a dedicated test database initially:

```text
DATABASE_URL=postgres://cafepos:cafepos@localhost:5432/cafepos_test
```

Test setup should:

- run migrations,
- seed deterministic menu/tables/admin,
- clean mutable tables between tests,
- avoid sharing test state.

Consider Testcontainers later if CI needs self-contained Postgres.

Why not start with Testcontainers immediately:

- Adds Docker requirement and more moving parts.
- The repo already has a custom migration/seed CLI.
- A dedicated local/CI test DB is enough for the first guardrail phase.

### Browser E2E: Playwright

Use Playwright for P0 user-visible flows.

Why:

- It is purpose-built for modern web app E2E.
- Supports reliable locators, isolation, auto-waiting, traces, screenshots, and CI reporting.
- Better fit than Cypress here because the repo has real Next.js App Router flows plus separate backend service, and Playwright handles multi-page/admin/customer flows naturally.

Recommended package:

```text
@playwright/test
```

Playwright should cover only critical journeys, not every branch.

## Test Layers

### Layer 1: Unit Tests

Fast, no DB, no browser.

Targets:

- `app/src/features/admin-console/lib/admin-console-helpers.ts`
- `app/src/features/admin-console/lib/admin-console-selectors.ts`
- `app/src/features/purchases/lib/purchase-draft.ts`
- `app/src/lib/menu-search.ts`
- `app/src/lib/business-day.ts`
- `app/src/lib/receipt-print.ts`
- `app/src/lib/kot-print.ts`
- `packages/backend-contract/src/schemas.ts`

Examples:

- price parsing handles empty, invalid, negative, decimal, comma values.
- selected admin order items derive half/full/non-portioned rows correctly.
- settlement summary excludes cancelled orders.
- tab sorting prioritizes matching phone, then due amount, then name.
- purchase draft totals and unit-price labels are correct.
- Zod schemas reject invalid order/session/tab payloads.

### Layer 2: Backend Integration Tests

Fastify route tests with real app instance and test DB.

Targets:

- validation,
- auth,
- mutations,
- database state changes,
- API response shape,
- cache invalidation/live broadcast hooks where practical.

Use fake/stub `LiveHub` where direct WebSocket behavior is not the focus.

### Layer 3: Browser E2E Tests

Full user-visible flows through Next app + backend + test DB.

Targets:

- P0 business flows only.
- No internal implementation assertions.
- Prefer accessible locators and visible text.

### Layer 4: Optional Component Tests

Add later if useful.

Good candidates:

- `AdminOrderDialog`
- `SettlementDialog`
- `TransferToTabDialog`
- `AdminPurchasesClient` once split further

Do not use component tests as the main guardrail for money/order workflows. Those need backend integration and E2E coverage.

## P0 Flow Inventory

### P0-1: Customer Places Table Order

User story:

Customer opens table page, starts or resumes a session, selects menu items, places an order.

Coverage:

- Browser E2E.
- Backend integration for session creation and `POST /orders/table`.
- Unit tests for item/portion selection where logic is extracted.

Assertions:

- table page loads active menu,
- session is created or verified,
- order submit succeeds,
- order appears in customer order history,
- backend stores order and order items,
- admin overview includes the order.

### P0-2: Admin Sees Customer Order

User story:

Admin logs in and sees newly placed customer order in active orders/session view.

Coverage:

- Browser E2E.
- Backend integration for `GET /admin/overview`.

Assertions:

- admin login succeeds,
- active order appears with customer/table/item/total,
- order status is `placed`,
- table session shows current order count.

### P0-3: Admin Creates Table Order

User story:

Admin creates an order for an existing or new table session.

Coverage:

- Browser E2E.
- Backend integration for `POST /admin/orders`.

Assertions:

- admin can select table,
- admin can add menu item/custom item,
- submit succeeds,
- table session exists if needed,
- order appears in active orders and table details,
- total cents are correct.

### P0-4: Admin Creates Out Check Order

User story:

Admin creates an out-check order for a non-table customer.

Coverage:

- Browser E2E.
- Backend integration for `POST /admin/orders`.

Assertions:

- admin selects out-check mode,
- customer name is required,
- order creates a new out check,
- out check appears in active service,
- subsequent order can be added to the same out check.

### P0-5: Admin Updates Order Status

User story:

Admin moves order from placed to preparing/served/cancelled.

Coverage:

- Backend integration.
- Small E2E assertion in admin flow if cheap.

Assertions:

- valid status change succeeds,
- invalid status returns 400,
- cancelled order is excluded from billable settlement totals,
- admin overview reflects updated status.

### P0-6: Admin Edits Order Item

User story:

Admin decrements or removes an order item.

Coverage:

- Backend integration.
- Unit test for billable/total calculation.

Assertions:

- decrement reduces quantity and totals,
- remove deletes item,
- removing final item cancels or handles order according to current behavior,
- admin overview reflects new totals.

### P0-7: Clear/Settle Table With Cash

User story:

Admin settles a table, optionally prints receipt, records cash, closes session.

Coverage:

- Browser E2E for happy path.
- Backend integration for `DELETE /admin/tables/:tableId/session`.

Assertions:

- active session exists before clearing,
- billable orders are included,
- cancelled orders are excluded,
- cash settlement closes/archives session,
- table no longer appears active,
- old orders do not remain in active service.

### P0-8: Close Out Check With Cash

User story:

Admin closes an out check as paid by cash.

Coverage:

- Browser E2E for happy path.
- Backend integration for `POST /admin/out-checks/:outCheckId/close`.

Assertions:

- out check exists before close,
- close succeeds,
- out check disappears from active service,
- associated orders are archived/settled according to current backend behavior.

### P0-9: Transfer Table Session To Tab

User story:

Admin transfers table session charges to a customer tab.

Coverage:

- Backend integration.
- Browser E2E after table/out-check basics are stable.

Assertions:

- tab account exists or is created,
- transfer succeeds,
- table session closes,
- tab due increases by billable order total,
- cancelled orders are excluded.

### P0-10: Transfer Out Check To Tab

User story:

Admin transfers out-check charges to a tab.

Coverage:

- Backend integration.
- Browser E2E if this is core operational flow.

Assertions:

- transfer succeeds,
- out check closes/disappears from active service,
- tab due increases correctly,
- duplicate transfer is prevented or returns safe conflict.

### P0-11: Tab Payment

User story:

Admin records a payment against a tab.

Coverage:

- Backend integration.
- Browser E2E for tab page later.

Assertions:

- payment reduces due,
- payment cannot be negative/invalid,
- tab detail shows charge/payment history.

### P0-12: Admin Purchases

User story:

Admin creates purchase, vendors, and purchase items.

Coverage:

- Backend integration for purchase CRUD.
- Browser E2E can be P1 unless purchase tracking is operationally critical.

Assertions:

- vendor/item creation works,
- purchase line totals persist,
- edit purchase replaces lines correctly,
- delete purchase removes or archives according to current behavior.

## P1 Flow Inventory

- guest service request for payment/assistance,
- customer session restore,
- admin dashboard report filtering,
- receipt/KOT token generation,
- receipt/KOT print pages render expected payload,
- admin login refresh/logout,
- vendor/purchase item activate/deactivate,
- menu/table config validation and sync,
- live WebSocket event delivery.

## Suggested Test File Structure

```text
app/
  src/
    features/
      admin-console/
        lib/
          admin-console-selectors.test.ts
          admin-console-helpers.test.ts
      purchases/
        lib/
          purchase-draft.test.ts
    lib/
      menu-search.test.ts
      receipt-print.test.ts
      kot-print.test.ts

packages/
  backend-contract/
    src/
      schemas.test.ts

service/
  src/
    test/
      build-test-app.ts
      test-db.ts
      fixtures.ts
    domains/
      live-ordering/
        live-ordering.integration.test.ts
      admin-live/
        admin-live.integration.test.ts
      tabs-out-checks/
        tabs-out-checks.integration.test.ts
      purchases/
        purchases.integration.test.ts

e2e/
  customer-order.spec.ts
  admin-order.spec.ts
  settlement.spec.ts
  tabs.spec.ts
```

## Recommended Scripts

Root:

```json
{
  "test": "npm run test:unit && npm run test:integration",
  "test:unit": "npm run test:unit -w app && npm run test:unit -w @cafepos/backend-contract && npm run test:unit -w service",
  "test:integration": "npm run test:integration -w service",
  "test:e2e": "playwright test",
  "test:all": "npm run lint && npm run typecheck && npm run test && npm run test:e2e"
}
```

Workspace scripts should be adjusted during implementation.

## Recommended Rollout

### Step 1: Install Test Foundation

Add:

- Vitest,
- coverage provider,
- Playwright,
- test scripts.

Do not write many tests yet. First make one tiny unit test and one smoke integration test pass.

### Step 2: Unit Tests For Extracted Logic

Cover:

- `admin-console-selectors.ts`,
- `admin-console-helpers.ts`,
- `purchase-draft.ts`,
- receipt/KOT payload builders,
- contract schemas.

### Step 3: Backend Integration P0

Cover:

1. table session create,
2. customer table order,
3. admin overview sees order,
4. admin table order,
5. admin out-check order,
6. order status/item mutation,
7. clear table,
8. close out check,
9. transfer to tab,
10. tab payment.

### Step 4: E2E P0

Cover:

1. customer places table order,
2. admin sees customer order,
3. admin creates table order,
4. admin creates out-check order,
5. admin clears table,
6. admin closes out check,
7. transfer to tab if stable enough.

### Step 5: CI Gate

Pull request gate:

- `npm run lint`
- `npm run typecheck`
- `npm run test:unit`
- backend integration tests

Nightly or pre-release:

- Playwright E2E
- build
- optional coverage report

## Initial Coverage Targets

Do not chase arbitrary coverage immediately.

Better first target:

- 100% of P0 backend mutation routes have at least one happy-path integration test.
- 100% of P0 money/order mutation routes have at least one invalid-input or conflict test.
- 3-5 browser E2E tests cover the main cafe operations.
- Extracted pure helper modules have focused unit coverage.

Later target:

- 70%+ statement coverage for pure/domain logic.
- No minimum coverage gate for UI components until the UI is more modular.

## Testing Rules

- Prefer backend integration tests for business correctness.
- Prefer Playwright for user-visible journeys.
- Prefer unit tests for pure helper/selector logic.
- Avoid brittle tests tied to CSS classes or component internals.
- Use stable accessible names and roles in E2E.
- Every P0 test should set up its own data or reset state.
- Never rely on test execution order.
- Use deterministic menu/table/admin fixtures.
- Keep print/browser popup behavior behind simpler assertions first.

## First Tests To Write

Start here:

1. Unit: `admin-console-selectors.test.ts`
   - selected items for normal/half/full menu items,
   - settlement excludes cancelled orders,
   - tab sorting prioritizes matching phone.

2. Unit: `purchase-draft.test.ts`
   - line unit price calculation,
   - empty/invalid price parsing,
   - total calculation.

3. Integration: `live-ordering.integration.test.ts`
   - create table session,
   - place customer order,
   - assert order exists in admin overview.

4. Integration: `admin-live.integration.test.ts`
   - create admin table order,
   - update order status,
   - clear table session.

5. E2E: `customer-order.spec.ts`
   - customer opens table page,
   - starts session,
   - adds item,
   - places order,
   - sees order history.

6. E2E: `admin-order.spec.ts`
   - admin logs in,
   - sees customer order,
   - creates admin out-check order.
