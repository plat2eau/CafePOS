# Phase 00: Architecture Decisions

This document records the starting SaaS decisions for Phase 01 and Phase 02 implementation.

## Decision 1: Tenant URL Strategy

CafePOS will support a transition-friendly tenant URL strategy:

- Current Vercel/domainless mode uses path-based cafe slugs.
- Future production branded mode uses cafe subdomains.
- Both modes resolve to the same `cafeSlug` and then to the same `cafes.id`.

This lets development and early pilots run on a Vercel URL such as:

```text
https://cafe-pos-app-chi.vercel.app/c/cheekoos/table/1
```

and later move to:

```text
https://cheekoos.cafepos.in/table/1
```

without changing the tenant data model.

### Admin URLs

Authenticated product URLs can work in two modes during the transition.

Current Vercel mode:

```text
/admin/...
```

or, where explicit cafe context is useful before login/switching:

```text
/c/[cafeSlug]/admin/...
```

Future branded mode:

```text
https://[cafeSlug].cafepos.in/admin/...
```

The active cafe is resolved from the authenticated user's memberships, not from an arbitrary
trusted request body.

If a user belongs to one active cafe, the app may select it automatically. If a user belongs to
multiple active cafes, the app must provide a cafe switcher.

### Global QR entry links

New printed table QR codes use `/q/[token]`, where a random UUID is unique across all tables.
This entry route resolves the token to its owning cafe and canonical table ID, then temporarily
redirects to the existing tenant-scoped ordering page. It creates no session and grants no PIN
bypass. Tokens survive label and cafe-slug changes. Global lookup is an explicit exception only
for locating the cafe; subsequent workflows remain tenant-scoped. Existing scoped IDs/aliases
continue working. Table management issues global paths and no longer offers alias editing.

### Guest Table URLs

Current Vercel guest ordering URLs:

```text
/c/[cafeSlug]/table/[tableId]
```

Future branded guest ordering URLs:

```text
https://[cafeSlug].cafepos.in/table/[tableId]
```

Table links also accept one configured QR alias per table: `/c/[cafeSlug]/table/[code]`.
Legacy table-ID links remain valid. Aliases are unique within a cafe and cannot collide with another
table's ID. Guest pages resolve codes within the cafe before reading cookies or starting any
session workflow; cookies, storage, orders, and receipts always use the canonical table ID.
Changing/clearing an alias invalidates its previous URL; no historical alias redirects are kept.

The service must resolve `cafeSlug` and `tableId` together. `tableId` alone is not a tenant-safe
identifier.

Tenant resolution order:

1. If the request host is a tenant subdomain such as `cheekoos.cafepos.in`, extract `cheekoos`.
2. Otherwise, if the path starts with `/c/[cafeSlug]`, extract the slug from the path.
3. Otherwise, reject the request as missing tenant context.
4. Never resolve guest table traffic by `tableId` alone.

### Retired Table URLs

Current URLs shaped as:

```text
/table/[tableId]
```

are retired and should not be issued, linked, or registered as guest ordering routes. Real cafe QR
traffic should use `/c/[cafeSlug]/table/[tableId]` until cafe subdomains are available.

## Decision 2: Cafe Identity

`cafes` is the operational tenant table.

Each cafe has:

- stable `id`
- public `slug`
- display `name`
- operational `status`
- settings row
- memberships
- business data scoped by `cafe_id`

Future multi-location support should introduce an organization/account layer above cafes only
after real customer demand. Do not build that in Phase 01.

## Decision 3: Membership and Roles

`admin_users` is global identity. `cafe_memberships` is cafe-specific access.

Roles:

- `owner`: cafe setup, settings, staff, billing/license, exports, operational access.
- `admin`: daily management, reports, menu/table operations if enabled, purchases, tabs.
- `staff`: operational POS workflows with limited management access.

New authorization should read roles from `cafe_memberships`, not from `admin_users.role`.

During migration, `admin_users.role` can remain for compatibility until all callers move to
membership roles.

## Decision 4: Request Context

Authenticated service routes should resolve a request context before domain logic runs.

Target context:

```ts
type CafeRequestContext = {
  requestId: string
  userId: string
  cafeId: string
  role: 'owner' | 'admin' | 'staff'
  membershipId: string
}
```

Domain repositories should receive this context or a validated `cafeId` derived from it. They
should not trust `cafeId` from arbitrary admin request bodies.

## Decision 5: Session Behavior

Admin accounts may have multiple active sessions.

Ordinary logout revokes only the current access/refresh token pair. Global logout should be a
separate explicit workflow if added later.

Refresh-token flows must preserve this session model and must not accidentally revoke other
devices.

## Decision 6: Public Guest Access

Guest table ordering is unauthenticated but tenant-scoped.

Guest workflows must validate:

- cafe slug
- table ID within cafe
- active table state
- active session ownership
- menu item ownership

Guest APIs should return not-found or invalid-session behavior without revealing other-cafe data.

## Decision 7: Deployment Topology

Phase 00 target topology:

| Environment | App Origin | Service Origin |
| --- | --- | --- |
| development | `http://localhost:3000` | `http://localhost:4000` |
| current Vercel | `https://cafe-pos-app-chi.vercel.app` | current hosted service URL |
| staging | `https://staging-app.cafepos.in` plus path-based tenant routes, later `https://[cafeSlug].staging.cafepos.in` if supported | `https://staging-api.cafepos.in` |
| production | `https://app.cafepos.in` and wildcard `https://[cafeSlug].cafepos.in` | `https://api.cafepos.in` |

The exact domains can change, but the separation between staging and production should not.

## Decision 8: Support Console Access

Support-console access should be separate from normal cafe membership.

Reason:

- A support operator may need to view cafe status across tenants.
- A cafe staff member should not gain support privileges through cafe membership.

Implementation can start simple in Phase 05, but the permission model should remain separate.

## Decision 9: Print and Hardware Boundary

The hosted web app remains the product source of truth.

Windows and Android apps should be wrappers around the hosted app and expose narrow native bridge
capabilities:

- list printers
- print receipt
- print KOT
- open cash drawer where supported

Print tokens and payloads must include tenant identity. Native wrappers must not bypass backend
authorization.

## Phase 01 Readiness

Phase 01 may start when:

- hybrid path/subdomain `cafeSlug` resolution is accepted.
- `admin_users` as global identity is accepted.
- `cafe_memberships` as role source of truth is accepted.
- Current-session logout behavior is preserved.
- Explicit tenant provisioning is accepted for development, tests, and production workflows.

### Many-to-one global QR mappings

Global `/q/[token]` resolution uses `table_qr_mappings`: each UUID belongs to one canonical cafe/table pair, while a table accepts multiple UUIDs. Existing primary tokens are backfilled; new primary tokens register automatically. Owner/admin attachment rejects hashes already owned by another table and is idempotent for the same table. Extra mappings do not change session ownership, PIN checks, or tenant scope. No batch printing, inventory, or reassignment workflow is introduced.

After migration 0045, tables have no primary token or automatic QR generation. Existing generated hashes remain ordinary mappings; owner/admin users attach the preprinted hashes they need.
