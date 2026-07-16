# CafePOS Backend Service Plan

## Goal
Build a dedicated backend service for CafePOS while keeping the current Next.js app stable.

The app already has an internal backend boundary:

```ts
Next app -> Backend interface -> SupabaseBackend -> Supabase
```

The next target shape is:

```ts
Next app -> Backend interface -> HttpBackendClient -> CafePOS Backend Service -> Postgres
```

The backend service should be independent from Supabase at runtime. Existing Supabase migrations and code can be used as a reference during migration, but the service should connect to a normal Postgres database through `DATABASE_URL` and own business workflows, validation, authorization, transactions, and persistence access.

## Current Starting Point
- `app/src/lib/backend/types.ts` defines the domain contract.
- `app/src/lib/backend/index.ts` exports the app-wide `backend`.
- `app/src/lib/backend/supabase/*` contains the current legacy Supabase-backed implementation.
- Next pages, route handlers, and server actions now mostly consume the backend boundary instead of calling Supabase directly.
- The existing app uses Next.js, TypeScript, Supabase, and server routes under `app/src/app/api`; the new service should replace that dependency with direct Postgres access over time.

## Principles
- Keep the Next app behavior unchanged while moving ownership behind the boundary.
- Treat `Backend` as the compatibility contract during migration.
- Move one domain at a time.
- Prefer service endpoints that express business workflows, not generic table access.
- Keep database implementation details out of the frontend and route handlers.
- Add contract tests before swapping a domain to HTTP.
- Make failures explicit with stable error codes, HTTP statuses, and messages.

## Proposed Service Shape
Create a new backend package, likely:

```text
service/
  src/
    domains/
      admin/
      auth/
      menu/
      orders/
      out-checks/
      purchases/
      table-sessions/
      tabs/
    infra/
      postgres/
      config/
      http/
    server.ts
  migrations/
  seeds/
```

Technology choice: Fastify + TypeScript + Zod or TypeBox schemas.

Runtime database: plain Postgres via `DATABASE_URL`, not Supabase SDK/API.

## Milestones

### Milestone 1: Service Scaffold
**Status:** Done

Create the backend service without changing app behavior.

Tasks:
- Add a `service/` package with TypeScript, lint/typecheck scripts, and local dev script.
- Add a health endpoint: `GET /health`.
- Add a readiness endpoint: `GET /ready`.
- Add config loading for `DATABASE_URL`, database SSL mode, frontend origin, service host, and service port.
- Add structured error handling and request logging.
- Add CORS configuration for the Next app origin.
- Add a README section or env example for service variables.

Success criteria:
- Service starts locally.
- `GET /health` returns a stable response.
- `GET /ready` checks Postgres reachability.
- Lint/typecheck can run for the service.
- No Next app behavior changes.

Progress:
- Added `service/` as an npm workspace.
- Added a Fastify service scaffold with config validation, CORS, Helmet, structured error responses, request logging, and a Postgres pool.
- Added `GET /health` and `GET /ready`.
- Added service lint, typecheck, build, start, dev, and clean scripts.
- Added `service/.env.example` and `service/README.md`.
- Verified the built service responds from `/health` with only Postgres service env configured.

### Milestone 2: Postgres Schema Baseline
**Status:** Done

Create a service-owned database schema that can run on any normal Postgres instance.

Tasks:
- Create a service migration system and command.
- Port the current schema from `supabase/migrations` into service-owned Postgres migrations.
- Remove Supabase-specific assumptions where possible, such as RLS policies, Supabase Auth user dependencies, and RPC-only workflows.
- Create seed data for local development.
- Add a local Postgres setup path, likely Docker Compose or documented external Postgres.
- Add migration status/reset commands for development.

Success criteria:
- A fresh Postgres database can be migrated without Supabase.
- The migrated schema supports the current CafePOS workflows.
- Local seed data can boot the app into a usable development state.
- The service can run `/ready` against the migrated database.

Progress:
- Added service-owned SQL migrations in `service/migrations/`.
- Added development seed SQL in `service/seeds/`.
- Added a `pg`-based migration runner at `service/src/db/cli.ts`.
- Added `db:migrate`, `db:seed`, `db:status`, and guarded `db:reset` scripts.
- Consolidated the current CafePOS schema into a plain Postgres baseline without Supabase RLS/Auth dependencies.
- Applied the baseline migration to the local `cafepos` database.
- Seeded local development tables/menu data.
- Verified `/ready` can reach the migrated Postgres database.

### Milestone 3: Shared Contract Package
**Status:** Not started

Make request/response types and schemas reusable by both the Next app and the service.

Tasks:
- Decide whether to keep contracts in `app/src/lib/backend/types.ts` temporarily or move shared contracts to a package like `packages/backend-contract`.
- Add runtime schemas for endpoint inputs and outputs.
- Map current `BackendMutationError` into a service-safe error response format.
- Avoid exporting generated database row types directly across the HTTP boundary where possible.

Success criteria:
- The service and Next app import the same contract types or generated client types.
- Runtime validation exists for all migrated endpoints.
- Contract shape remains compatible with the existing `Backend` interface.

### Milestone 4: HTTP Backend Client
**Status:** Not started

Add a Next-side implementation of `Backend` that calls the service over HTTP.

Tasks:
- Add `app/src/lib/backend/http/`.
- Implement a small HTTP client with timeout, JSON parsing, auth forwarding, and typed error mapping.
- Add an environment flag such as `BACKEND_MODE=legacy|http`.
- Keep the legacy backend implementation as the default until service domains are verified.
- Add tests or smoke scripts that compare selected legacy backend and HttpBackend responses.

Success criteria:
- Next can instantiate either the legacy backend implementation or `HttpBackendClient`.
- No caller outside `app/src/lib/backend/index.ts` needs to know which implementation is active.
- HTTP failures are mapped into existing app error shapes.

### Milestone 5: Service-Owned Auth and Admin Session Boundary
**Status:** Not started

Move admin auth verification and staff profile lookup behind the service.

Scope:
- `auth.verifySession`
- `auth.getAdminContext`
- `auth.requireAdmin`
- Staff profile lookup and role checks

Tasks:
- Define how admin cookies/tokens are forwarded from Next to the service.
- Define the replacement admin session model for the service.
- Add admin users/staff tables or adapt existing staff tables for service-owned auth.
- Add password hashing, login, logout, session refresh, and session revocation.
- Add service middleware that validates service-owned admin sessions.
- Centralize admin authorization checks in the service.
- Keep client-side login/logout helper behavior unchanged only until the service auth endpoints replace it.

Success criteria:
- Admin route handlers can validate through the service.
- Unauthorized and expired sessions return stable error codes.
- Existing admin login/session flows still work.

### Milestone 6: Live Ordering Domain
**Status:** Not started

Move the guest-facing table ordering workflows first because they are core to the product.

Scope:
- `tableSessions.createOrRefreshSession`
- `tableSessions.restoreSession`
- `tableSessions.getOrderingPageData`
- `tableSessions.createServiceRequest`
- `orders.placeTableOrder`

Tasks:
- Add service routes for table session lifecycle and guest order placement.
- Move validation and identity/session-pin logic into the service.
- Preserve existing order identity behavior.
- Add contract tests for success, invalid session, inactive table, empty cart, and unavailable item cases.

Success criteria:
- Guest can start/restore a table session through the service.
- Guest can place an order through the service.
- Table ordering page data loads through the service.
- Existing UI and server action response shapes remain unchanged.

### Milestone 7: Admin Live Operations
**Status:** Not started

Move admin ordering controls and table session operations.

Scope:
- `admin.getOverview`
- `orders.createAdminOrder`
- `orders.updateStatus`
- `orders.updateItem`
- `tableSessions.clearSession`
- Receipt/KOT token reads if they belong with live operations

Tasks:
- Add service routes for admin overview and order mutation workflows.
- Ensure every mutation requires admin authorization.
- Keep table/session revalidation hints in response payloads where the Next app needs them.
- Add tests for order status transitions and item decrement/remove behavior.

Success criteria:
- Admin console live ordering actions work through the service.
- Authorization is enforced in the service.
- Kitchen/receipt printing paths still receive the data they need.

### Milestone 8: Tabs and Out-Checks
**Status:** Not started

Move workflows currently backed by Supabase RPCs into service-owned Postgres transactions.

Scope:
- `outChecks.getReceipt`
- `outChecks.closeOutCheck`
- `outChecks.transferOutCheckToTab`
- `tabs.getTabs`
- `tabs.getTabDetail`
- `tabs.createTab`
- `tabs.addPayment`
- `tabs.transferTableSessionToTab`

Tasks:
- Recreate current RPC behavior as explicit service-managed Postgres transactions.
- Add idempotency or duplicate-submit protection for payment and transfer actions.

Success criteria:
- Tab and out-check workflows run through the service.
- RPC behavior is replaced with explicit service code and SQL transactions.
- Transfer/payment actions have clear success and failure semantics.

### Milestone 9: Purchases, Vendors, and Reporting
**Status:** Not started

Move lower-risk admin data domains after the core ordering workflows are stable.

Scope:
- `admin.getDashboard`
- `admin.getSchemaReadinessReport`
- `menu.getCategories`
- `menu.getItems`
- `menu.getTables`
- `purchases.*`

Tasks:
- Add service routes for dashboard reporting, menu reads, vendors, purchase items, purchases, and purchase lines.
- Move purchase payload validation into the service.
- Decide whether schema readiness remains an app feature, service health check, or admin-only diagnostic endpoint.

Success criteria:
- Admin dashboard and purchases pages use the service.
- Purchase writes are validated and persisted by the service.
- Menu/table reads no longer require direct Next-to-database access.

### Milestone 10: Observability and Operational Hardening
**Status:** Not started

Prepare the service for real use beyond local development.

Tasks:
- Add request IDs and propagate them back to the Next app.
- Add structured logs for mutations and failures.
- Add health/readiness endpoints.
- Add rate limits for guest-facing endpoints.
- Add input size limits.
- Add basic metrics for request count, latency, and error rate.
- Document deployment variables and startup checks.

Success criteria:
- Failures can be traced across Next and the service.
- Guest endpoints have basic abuse protection.
- Service readiness can be checked by hosting infrastructure.

### Milestone 11: Cutover and Cleanup
**Status:** Not started

Remove the old direct Supabase implementation from the Next app once all domains are served by the backend service.

Tasks:
- Switch default `BACKEND_MODE` to `http`.
- Run a final direct Supabase usage audit in `app/src`.
- Remove client-side Supabase auth code once service-owned auth is in place.
- Delete or archive `app/src/lib/backend/supabase/*` after confidence is high.
- Update docs to describe the new architecture.

Success criteria:
- Next app no longer needs Supabase data access.
- Persistence lives behind the backend service using Postgres.
- The app can be deployed with a service URL and no server-side Supabase data implementation.

### Post-Service Milestone: Config-Driven Menu and Table Sync
**Status:** Not started

Add a simple way to manage tables and menu items through service-owned configuration files after the backend service migration is complete.

Goal:
- Store table and menu definitions in JSON checked into the repo or deployed beside the service.
- Let the service reference that JSON as the source for tables, menu categories, and menu items.
- Provide a workflow where updating the JSON and restarting the service can update the database.

Possible shape:

```text
service/config/
  tables.json
  menu.json
```

Tasks:
- Define JSON schemas for tables, menu categories, menu items, pricing, availability, and sort order.
- Add validation for config files at service startup or through a dedicated command.
- Add a sync command such as `npm run config:sync -w service`.
- Decide whether sync should run automatically on every server start, only in development, only behind an env flag, or only through an explicit command.
- Make sync idempotent so repeated runs do not create duplicates.
- Decide how deletes should behave: deactivate missing items, hard delete unused records, or require explicit `is_active: false`.
- Document how a cafe operator edits tables/menu safely.

Success criteria:
- A menu/table JSON edit can be applied to Postgres without hand-written SQL.
- Restart-based sync behavior is clearly chosen and documented.
- Existing orders/history are not damaged when menu/table config changes.

## Suggested Endpoint Map

Initial endpoints can mirror the current `Backend` domains:

```text
GET    /health
GET    /ready

POST   /auth/admin/verify-session
POST   /auth/admin/login
POST   /auth/admin/logout
POST   /auth/admin/refresh
GET    /auth/admin/context

GET    /admin/overview
GET    /admin/dashboard
GET    /admin/schema-readiness

GET    /menu/categories
GET    /menu/items
GET    /menu/tables

GET    /tables/:tableId/ordering-page
POST   /tables/:tableId/sessions
POST   /tables/:tableId/sessions/restore
DELETE /tables/:tableId/sessions/:sessionId
POST   /tables/:tableId/service-requests

POST   /orders/table
POST   /orders/admin
PATCH  /orders/:orderId/status
PATCH  /orders/:orderId/items/:itemId

GET    /out-checks/:outCheckId/receipt
POST   /out-checks/:outCheckId/close
POST   /out-checks/:outCheckId/transfer-to-tab

GET    /tabs
POST   /tabs
GET    /tabs/:tabId
POST   /tabs/:tabId/payments
POST   /tables/:tableId/sessions/:sessionId/transfer-to-tab

GET    /purchases
POST   /purchases
PATCH  /purchases/:purchaseId
DELETE /purchases/:purchaseId
GET    /purchases/data
GET    /vendors
POST   /vendors
PATCH  /vendors/:vendorId/status
GET    /purchase-items
POST   /purchase-items
PATCH  /purchase-items/:itemId/status
```

This map is a starting point, not a promise. Prefer fewer, clearer workflow endpoints when the implementation reveals better boundaries.

## Verification Checklist
Run after each migrated domain:

```powershell
npm run lint
npm run typecheck
```

Also run the matching service checks once they exist:

```powershell
npm run lint --workspace service
npm run typecheck --workspace service
npm test --workspace service
```

Database checks once migrations exist:

```powershell
npm run db:migrate --workspace service
npm run db:seed --workspace service
```

Manual smoke checks:
- Guest can start and restore a table session.
- Guest can place an order.
- Guest can request payment or assistance.
- Admin console loads overview.
- Admin can create an order.
- Admin can update order status.
- Admin can decrement/remove order items.
- Admin can close/clear a table.
- Out-check close and transfer flows work.
- Tabs can be created, viewed, paid, and receive transfers.
- Purchases and vendor/item admin flows still work.

## Open Decisions
- Which Postgres migration tool should the service use?
- Should shared contracts live in a workspace package or stay in the app until migration pressure grows?
- What service-owned auth/session model should replace Supabase Auth?
- Where should printing token generation and validation live?
- Should menu/table JSON sync run on every service start, behind an env flag, or only as an explicit command?
- Should removed menu/table JSON entries be deactivated or deleted?
- How should the service be deployed: same host as Next, separate process, serverless, or container?
- Do we need background jobs for order notifications, printing, cleanup, or reporting?
