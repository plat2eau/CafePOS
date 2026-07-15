# CafePOS Backend Boundary Plan

## Goal
Create an app-owned backend boundary so Supabase becomes an implementation detail, not something scattered through pages, route handlers, server actions, and UI code.

This makes future migration to a custom backend easier by giving the app one stable contract:

```ts
Backend -> SupabaseBackend today -> CustomBackend later
```

No websocket/realtime work is included in this plan.

## Current Context
The app currently has Supabase client helpers:

- `app/src/lib/supabase/server.ts`
- `app/src/lib/supabase/client.ts`

But actual Supabase calls are spread across:

- Server actions
- API route handlers
- Page loaders
- Auth helpers
- Data helpers like `admin-data.ts`
- Direct `.from(...)`, `.rpc(...)`, and `auth.*` usage

The first architectural goal is to introduce a domain-level `Backend` interface and a `SupabaseBackend` implementation.

## Target Shape
Create a backend contract grouped by domain:

```ts
export type Backend = {
  admin: AdminBackend
  auth: AuthBackend
  orders: OrdersBackend
  tableSessions: TableSessionsBackend
  outChecks: OutChecksBackend
  tabs: TabsBackend
  menu: MenuBackend
  purchases: PurchasesBackend
}
```

Avoid generic wrappers like:

```ts
backend.from('orders').select(...)
```

Prefer behavior-level methods:

```ts
backend.orders.placeTableOrder(input)
backend.admin.getOverview()
backend.tableSessions.closeSession(input)
backend.tabs.transferTableSessionToTab(input)
```

## Milestones

### Milestone 1: Backend Interface + SupabaseBackend Skeleton
**Status:** Done

Create the foundational abstraction without changing app behavior.

Tasks:
- Add a backend contract file, likely `app/src/lib/backend/types.ts`.
- Add `createSupabaseBackend()` implementation, likely under `app/src/lib/backend/supabase/`.
- Add a server-only entrypoint like `app/src/lib/backend/index.ts`.
- Define initial domain interfaces from existing app needs, not imagined future needs.
- Keep existing Supabase client helpers for now, but make `SupabaseBackend` the only new consumer.

Success criteria:
- TypeScript has a clear `Backend` interface.
- `SupabaseBackend` implements the interface.
- No UI behavior changes.
- No broad refactor yet.

### Milestone 2: Move Core Live Ordering Flow
**Status:** Done

Move the most important Supabase calls behind `Backend`.

Scope:
- Guest session create/refresh.
- Guest order placement.
- Guest service requests.
- Admin overview reads.
- Admin order status updates.
- Admin order item edits.
- Table session close/clear.

Success criteria:
- Core table/order/session flow no longer calls Supabase directly outside backend implementation.
- Existing routes/actions keep the same public API and UI behavior.

Progress:
- Guest table session create/refresh now goes through `Backend`.
- Guest table order placement now goes through `Backend`.
- Guest service requests now go through `Backend`.
- Admin overview API now reads through `Backend`.
- Admin order status updates now go through `Backend`.
- Admin order item edits now go through `Backend`.
- Admin table clear/close now goes through `Backend`.
- Admin order creation route now goes through `Backend`.
- Table page loader reads for table/session/menu/order history now go through `Backend`.

### Milestone 3: Move Tabs + Out-Checks
**Status:** Done

Abstract operations currently backed by Supabase RPCs.

Scope:
- Close out-check.
- Transfer out-check to tab.
- Transfer table session to tab.
- Create/list tabs.
- Add tab payments.

Success criteria:
- Supabase `.rpc(...)` calls are isolated inside `SupabaseBackend`.
- Future backend can replace these with transactions.

Progress:
- Close out-check now goes through `Backend`.
- Transfer out-check to tab now goes through `Backend`.
- Transfer table session to tab now goes through `Backend`.
- Create/list tabs now go through `Backend`.
- Add tab payments now goes through `Backend`.

### Milestone 4: Move Admin Reporting + Purchases
**Status:** Done

Move lower-risk reporting and admin inventory/accounting data access.

Scope:
- Admin dashboard.
- Vendors.
- Purchase items.
- Purchases.
- Purchase lines.
- Schema readiness checks if still needed.

Success criteria:
- Reporting and purchase features use backend interfaces.
- Supabase direct usage keeps shrinking toward zero outside backend implementation.

Progress:
- Admin dashboard API and page now read through `Backend`.
- Admin purchases page and API now read through `Backend`.
- Vendor create/update now go through `Backend`.
- Purchase item create/update now go through `Backend`.
- Purchase create/update/delete and purchase lines now go through `Backend`.
- Purchase payload validation now receives vendor/item data from `Backend`.
- Schema readiness checks now run through `Backend`.

### Milestone 5: Auth Boundary
**Status:** Done

Wrap Supabase Auth behind app-owned auth methods.

Scope:
- Admin login/session verification.
- Staff profile lookup.
- Admin cookies.
- Logout/session refresh.
- Client-side login/logout components that call `createBrowserSupabaseClient()`.

Success criteria:
- UI and route handlers call app auth methods.
- Supabase Auth can later be replaced without changing login components broadly.

Progress:
- Admin session verification route now verifies tokens through `Backend`.
- Server admin auth context now delegates Supabase Auth/session/profile checks to the backend implementation.
- Staff profile lookup for auth now lives behind the auth boundary.
- Admin login form now uses an app-owned client auth helper instead of importing Supabase directly.
- Admin logout button/profile menu now use an app-owned client auth helper instead of importing Supabase directly.

### Milestone 6: Direct Supabase Usage Audit
**Status:** Done

Search and remove remaining direct Supabase calls outside the implementation layer.

Audit commands:

```powershell
Get-ChildItem -Path app/src -Recurse -File | Select-String -Pattern 'createServerSupabaseClient','createBrowserSupabaseClient','supabase\\.','\\.from\\(','\\.rpc\\(','auth\\.'
```

Success criteria:
- Direct Supabase usage remains only in:
  - `app/src/lib/supabase/*`
  - `app/src/lib/backend/supabase/*`
- Any exceptions are documented.

Progress:
- Admin out-check receipt-token route now reads through `Backend`.
- Table session restore route now reads through `Backend`.
- Duplicate admin table-session clear route now uses `Backend`.
- Legacy `app/src/lib/admin-data.ts` Supabase reads moved to `app/src/lib/backend/supabase/admin-data.ts`.
- `app/src/lib/admin-data.ts` is now type-only compatibility exports.
- Client-side Supabase Auth adapter moved to `app/src/lib/backend/supabase/admin-auth-client.ts`.
- Broad audit also reports false positives for display text like "Supabase Auth", `auth.profile`, and JavaScript `Array.from(...)`; these are not backend-client usage.

## Implementation Rules
- Keep behavior unchanged.
- Do not redesign routes or response shapes during abstraction.
- Extract existing logic first; improve internals only after tests pass.
- Prefer domain methods over generic database helpers.
- Keep types close to existing app types where possible.
- Avoid a huge all-at-once rewrite; migrate by feature area.

## Verification
Run after each milestone:

```powershell
npm run lint
npm run typecheck
```

Also manually verify:
- Guest can start/restore table session.
- Guest can place order.
- Admin console loads overview.
- Admin can update order status.
- Admin can close/clear table.
- Out-check and tab flows still work after their milestone.
