# Repository Refactor Plan

## Purpose

This document records the current repository health assessment and a practical uplift plan for moving CafePOS toward enterprise-grade maintainability.

The goal is not to rewrite the product. The goal is to reduce risk, improve modularity, create stronger architectural boundaries, and make future SaaS work easier to build safely.

## Current Assessment

The repository is functional but carrying meaningful maintainability debt.

Positive signals:

- `npm run typecheck` passes across all workspaces.
- `npm run lint` passes across all workspaces.
- The monorepo has a reasonable high-level shape:
  - `app`: Next.js frontend.
  - `service`: Fastify backend service.
  - `packages/backend-contract`: shared schemas and TypeScript contracts.
- The backend already has domain folders.
- The frontend already has reusable UI primitives and a UI composition guide.
- The shared contract package is a strong foundation for safer frontend/backend integration.

Primary risks:

- Very large frontend components concentrate too many responsibilities.
- Backend repository files mix SQL, business rules, mapping, caching, and mutation behavior.
- Behavioral test coverage appears minimal or absent.
- Some validation and normalization logic is duplicated between Next API routes, frontend clients, and backend service routes.
- Global CSS is large enough that screen-specific styling may be leaking into global scope.
- Generated or dependency artifacts can distort repository size analysis if not separated from source health checks.

## Major Hotspots

### Frontend

- `app/src/components/AdminConsole.tsx`
  - Approximately 2,876 LOC.
  - Combines rendering, state orchestration, admin order creation, table handling, out-check handling, tab transfer, KOT printing, receipt printing, formatting helpers, validation, and dialog workflows.
  - This is the largest maintainability and refactor risk in the app.

- `app/src/components/AdminPurchasesClient.tsx`
  - Approximately 1,386 LOC.
  - Combines purchase form state, vendor/item creation, purchase CRUD, formatting, validation, dialogs, and rendering.

- `app/src/components/GuestOrderingExperience.tsx`
  - Approximately 755 LOC.
  - Less urgent than `AdminConsole`, but still large enough to benefit from workflow extraction.

- `app/src/app/admin/dashboard/page.tsx`
  - Approximately 677 LOC.
  - Route files should ideally assemble screens and fetch data, not own large amounts of screen logic.

- `app/src/app/globals.css`
  - Approximately 2,292 LOC.
  - Some global CSS is intentional, but this should be gradually reduced to tokens, layout primitives, and truly app-wide utilities.

### Backend

- `service/src/domains/admin-live/repository.ts`
  - Approximately 653 LOC.
  - Mixes SQL, mapping, mutation results, overview caching, and business behavior.

- `service/src/domains/admin-reporting/repository.ts`
  - Approximately 631 LOC.
  - Reporting logic should be split into query builders, mappers, and service-level report assembly if it grows further.

- `service/src/domains/tabs-out-checks/repository.ts`
  - Approximately 629 LOC.
  - Contains high-impact settlement and transfer workflows that should be easier to test and reason about.

- `service/src/domains/live-ordering/repository.ts`
  - Approximately 576 LOC.
  - Important guest-facing flow; should be protected by tests before major restructuring.

- `service/src/domains/purchases/repository.ts`
  - Approximately 484 LOC.
  - Candidate for service/repository/mapper split after frontend purchases are simplified.

### Contract Package

- `packages/backend-contract/src/schemas.ts`
  - Approximately 384 LOC.
  - Still manageable, but should be split by domain as the API surface grows.

## Architectural Direction

### Frontend Target Shape

Move feature-specific logic out of `src/components/*` into feature modules.

Recommended structure:

```text
app/src/features/admin-console/
  AdminConsole.tsx
  components/
  hooks/
  lib/
  types.ts

app/src/features/purchases/
  AdminPurchasesClient.tsx
  components/
  hooks/
  lib/
  types.ts

app/src/features/guest-ordering/
  GuestOrderingExperience.tsx
  components/
  hooks/
  lib/
  types.ts
```

Route files should mostly:

- fetch initial data,
- validate route params,
- assemble the screen,
- delegate behavior to feature modules.

Shared app-level components can remain in `app/src/components/*`.

Low-level UI primitives should remain in `app/src/components/ui/*`.

### Backend Target Shape

Each backend domain should gradually move toward this shape:

```text
service/src/domains/example-domain/
  routes.ts
  schemas.ts
  service.ts
  repository.ts
  mappers.ts
  errors.ts
  types.ts
```

Responsibilities:

- `routes.ts`: HTTP concerns only. Auth hooks, request parsing, status codes, response sending.
- `schemas.ts`: request/response validation where domain-local schemas are needed.
- `service.ts`: business workflows, transactions, orchestration, domain decisions.
- `repository.ts`: SQL and persistence operations.
- `mappers.ts`: DB row to API/contract shape conversion.
- `errors.ts`: domain-specific error factories.
- `types.ts`: domain-local types that should not leak into the shared contract.

### Contract Package Target Shape

The contract package should become the source of truth for shared API schemas and types.

Recommended future structure:

```text
packages/backend-contract/src/
  index.ts
  common/
  auth/
  admin-live/
  live-ordering/
  tabs/
  purchases/
  reporting/
```

Use contract schemas to reduce duplicated validation across:

- frontend API clients,
- Next API routes,
- Fastify routes,
- tests.

## Refactor Principles

- Refactor in small, behavior-preserving slices.
- Add tests before extracting high-risk business behavior.
- Prefer extracting complete UI/workflow components over only moving helpers.
- Avoid visual rewrites while doing structural refactors.
- Keep route files thin.
- Keep repositories focused on persistence.
- Keep business workflows in services.
- Use shared schemas instead of hand-parsed request bodies where practical.
- Preserve existing user behavior unless a product change is explicitly requested.
- Do not introduce broad abstractions until repeated patterns are clear.
- Maintain passing `lint`, `typecheck`, and build checks after each meaningful slice.

## Component Size Budget

Frontend components should generally stay around 500 LOC or less.

This is a target budget, not a hard stop. A component can briefly exceed it during migration, but the direction of travel should be clear:

- route files assemble screens,
- screen components orchestrate feature state,
- workflow components own one user task,
- leaf components render one focused piece of UI.

When a component grows beyond the budget, prefer extracting by user workflow instead of extracting arbitrary markup. Examples:

- order composer dialog,
- active orders rail,
- table session card,
- out-check card,
- settlement dialog,
- transfer-to-tab dialog,
- purchase form,
- vendor dialog,
- purchase list.

## Recommended Sequence

### Phase 1: Guardrails

Add the minimum test foundation needed to refactor safely.

Recommended work:

- Add Vitest for unit tests.
- Add focused tests for pure helpers:
  - price parsing,
  - quantity calculations,
  - date formatting helpers where deterministic,
  - order item normalization,
  - purchase line total/unit price calculations.
- Add backend tests around high-risk mutations:
  - create admin order,
  - update order item,
  - clear table session,
  - transfer table session to tab,
  - transfer out-check to tab,
  - close out-check.
- Add a small Playwright smoke suite later for:
  - admin login,
  - admin order creation,
  - purchase creation,
  - guest ordering.

Acceptance criteria:

- Test script exists at the workspace level.
- A few high-value tests run locally.
- `npm run lint` and `npm run typecheck` continue to pass.

### Phase 2: Establish Feature Modules And Extract Complete Components

Start with complete UI/workflow extractions from large client components. Pure helpers can move when needed, but helper extraction alone is not sufficient.

Targets from `AdminConsole.tsx`:

- add order dialog,
- active orders rail,
- table session card,
- out-check card,
- KOT print dialog,
- receipt/settlement dialog,
- transfer-to-tab dialog.

Targets from `AdminPurchasesClient.tsx`:

- purchase form,
- vendor dialog,
- purchase item dialog,
- purchase list,
- purchase status/method selectors.

Acceptance criteria:

- Extracted components stay around 500 LOC or less.
- Large screen components shrink materially without changing user behavior.
- Extracted helpers have unit tests where practical.
- No visible UI changes.

### Phase 3: Extract Admin Console Workflows

Split `AdminConsole.tsx` by workflow, not by arbitrary component size.

Suggested extraction order:

1. `useAdminOrderComposer`
2. `AdminOrderComposer`
3. `KotPrintDialog` and KOT print helpers
4. `ReceiptPrintDialog` and receipt print helpers
5. `TransferToTabDialog`
6. `OutCheckPanel`
7. `TableSessionPanel`
8. `ActiveOrdersRail`

Acceptance criteria:

- `AdminConsole.tsx` becomes an orchestrating screen component.
- Extracted components receive explicit props.
- Workflow hooks expose intention-revealing commands rather than raw state sprawl.
- No user-facing behavior changes.

### Phase 4: Extract Purchases Workflows

Split `AdminPurchasesClient.tsx`.

Suggested extraction order:

1. `purchase-formatters.ts`
2. `purchase-draft.ts`
3. `usePurchaseDraft`
4. `PurchaseForm`
5. `VendorDialog`
6. `PurchaseItemDialog`
7. `PurchaseList`

Acceptance criteria:

- Purchase form behavior remains unchanged.
- Draft calculation logic is independently tested.
- Component responsibilities are clear.

### Phase 5: Thin Next API Routes

Reduce duplicated request parsing and business logic in `app/src/app/api/**`.

Recommended direction:

- Next API routes should handle:
  - cookie/session bridging,
  - frontend-specific revalidation,
  - proxying to the backend service,
  - frontend-safe error shape normalization.
- Backend service should own:
  - domain validation,
  - business rules,
  - mutations,
  - authorization decisions,
  - transaction boundaries.

Acceptance criteria:

- Request schemas are reused from `backend-contract` where available.
- Duplicated validation starts disappearing from Next routes.
- Backend remains the source of truth for business behavior.

### Phase 6: Split Backend Domains

Start with `admin-live`, because it supports the largest frontend hotspot.

Suggested `admin-live` split:

```text
service/src/domains/admin-live/
  routes.ts
  service.ts
  repository.ts
  mappers.ts
  errors.ts
  types.ts
```

Migration approach:

1. Extract row types and result types into `types.ts`.
2. Extract mapping functions into `mappers.ts`.
3. Extract domain error helpers into `errors.ts`.
4. Move orchestration/business workflows into `service.ts`.
5. Leave SQL in `repository.ts`.
6. Update `routes.ts` to call service functions.

Acceptance criteria:

- `repository.ts` becomes persistence-focused.
- Business workflows can be tested without reading the full SQL file.
- Route files remain thin.

### Phase 7: Split Contract Schemas

Once backend and frontend boundaries are clearer, split `packages/backend-contract/src/schemas.ts` by domain.

Recommended order:

1. common errors and health schemas,
2. auth schemas,
3. live ordering schemas,
4. admin live schemas,
5. tabs/out-checks schemas,
6. purchases schemas,
7. reporting schemas.

Acceptance criteria:

- Public exports from `packages/backend-contract/src/index.ts` remain stable.
- Consumers do not need to know internal schema file layout.
- Typecheck remains green.

### Phase 8: Reduce Global CSS

Use `app/UI_COMPOSITION.md` as the north star.

Keep global:

- theme tokens,
- app background,
- route shell layout,
- repeated layout utilities,
- truly global dialog/loading/notifier styles.

Move out of global:

- feature-specific selectors,
- one-off card variants,
- screen-only button/layout styles,
- styles that belong to reusable React components.

Acceptance criteria:

- New UI work does not add screen-specific global CSS.
- Existing feature styles are reduced gradually during feature refactors.

## Suggested Architecture Rules

Add these conventions before adding automated enforcement:

- `components/ui/*` must not import domain or feature logic.
- `components/*` may contain shared app compositions only.
- `features/*` owns feature-specific UI, hooks, helpers, and types.
- Feature modules should not import from other feature internals.
- Route files should not contain large business workflows.
- Backend routes should not contain SQL.
- Backend repositories should not decide HTTP status codes.
- Shared contract schemas should be preferred over duplicate request parsing.

Later, consider ESLint import-boundary rules once the folder structure is established.

## Success Metrics

Short-term:

- `AdminConsole.tsx` below 1,000 LOC.
- `AdminPurchasesClient.tsx` below 600 LOC.
- At least one test file per major domain workflow.
- `lint` and `typecheck` stay green.

Medium-term:

- `AdminConsole.tsx` below 400 LOC as a screen orchestrator.
- No backend repository file above 350 LOC unless it is intentionally query-heavy.
- Route files mostly below 150 LOC.
- Contract schemas split by domain.
- Global CSS trending downward, with fewer feature-specific selectors.

Long-term:

- Backend domain workflows are testable without invoking HTTP.
- Frontend feature workflows are testable without rendering the entire app.
- New SaaS/multi-tenant work can be added through domain services and contract schemas without expanding god files.

## Open Questions

1. Should refactoring prioritize the current single-cafe product, or should every change prepare directly for multi-tenant SaaS?
2. Are new test dependencies such as Vitest and Playwright acceptable?
3. Which area is most painful day to day:
   - `AdminConsole`,
   - purchases,
   - backend repositories,
   - CSS/UI consistency?
4. Should print token logic remain in the Next app for now, or move into the backend service as part of backend consolidation?
5. Should the custom migration runner remain, or should the project move to a standard migration tool before broader production rollout?

## Recommended First Move

Start with `AdminConsole.tsx`.

It is the largest file, touches the most user-facing admin workflows, and will slow down future product work if left as-is. The safest first step is to extract pure helper logic and add tests around it, then split workflows one at a time without changing the UI.
