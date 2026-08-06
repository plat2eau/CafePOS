# Phase 02: Identity, Roles, and Request Context

## Goal

Make every authenticated service request resolve a stable cafe access context:

- `userId`
- `cafeId`
- `role`
- membership status
- request ID

This phase turns the tenant schema into a usable security boundary.

## Core Design

Auth should answer two questions before domain code runs:

1. Who is the user?
2. Which cafe are they allowed to act inside for this request?

The answer should be represented as one typed context object and attached to the Fastify request.

Suggested service type:

```ts
type CafeRequestContext = {
  requestId: string
  userId: string
  cafeId: string
  role: 'owner' | 'admin' | 'staff'
  membershipId: string
}
```

## Auth Model

Current admin sessions should remain user-session based. Do not globally revoke all sessions on
ordinary logout.

Recommended behavior:

- Login validates email/password.
- Login returns user identity plus available cafe memberships.
- If the user has one active cafe, the app can select it automatically.
- If the user has multiple active cafes, the app should ask them to choose.
- The selected cafe can be stored client-side as an active cafe preference, but the backend must
  always validate membership before accepting it.
- Access and refresh tokens remain session tokens, not trusted cafe authorization by themselves.

## Role Model

Roles:

- `owner`: full cafe control, subscription/license actions, staff management, settings, data export.
- `admin`: daily operations, menu/table management if enabled, reports, purchases, tabs.
- `staff`: order operations, table sessions, KOT/receipt workflows, limited customer/tab actions.

Role checks should live in route pre-handlers or service workflow guards, not in React UI only.

Suggested helpers:

- `requireCafeMembership`
- `requireCafeRole`
- `requireOwner`
- `requireOwnerOrAdmin`
- `resolvePublicCafe`

## Public Guest Context

Guest ordering is unauthenticated but still tenant-scoped.

Recommended URL:

```text
/c/[cafeSlug]/table/[tableId]
```

This is the current Vercel-compatible form. The same tenant resolver should also support the
future branded form:

```text
https://[cafeSlug].cafepos.in/table/[tableId]
```

The Next app can resolve `cafeSlug` and `tableId`, then call service endpoints that either:

- include `cafeSlug` and `tableId`, letting the service resolve cafe context, or
- call a service endpoint that issues a short-lived table ticket for the cafe/table pair.

Do not let guest APIs read by `tableId` alone.

## Contract Changes

Update `packages/backend-contract` to represent:

- `owner` role.
- membership summary.
- selected cafe summary.
- authenticated cafe context response.
- forbidden responses where role is valid but insufficient.

Keep response shapes boring and stable. Prefer additive changes during migration.

## Frontend Changes

- Add a cafe-aware admin session loader.
- Add an active cafe selector if a user has multiple memberships.
- Store active cafe preference separately from auth tokens.
- Display cafe name/status in the product shell.
- Hide unauthorized actions in the UI, but still rely on backend authorization.
- Add clear disabled/past-due states when license gating lands later.

## Service Changes

- Extend `createRequireAdmin` into a tenant-aware auth layer.
- Load memberships from `cafe_memberships`.
- Attach `request.cafe` or `request.tenant` for cafe-scoped routes.
- Add route helpers for role gates.
- Keep `request.admin` temporarily if needed for compatibility, but migrate domain routes toward
  the new context object.
- Ensure auth cache keys account for membership changes or use a short TTL with invalidation.

## Test Strategy

- Login returns active cafe memberships.
- Inactive or deactivated users cannot authenticate.
- Deactivated memberships cannot access a cafe.
- Staff cannot call owner/admin-only endpoints.
- Admin can access allowed operational endpoints.
- Owner can manage staff/settings.
- A user with access to Cafe A but not Cafe B cannot select Cafe B.
- Logout revokes only the current session tokens.
- Refresh preserves the intended session model.

## Medium-Reasoning Milestones

### Milestone 02A: Extend Shared Role and Membership Contracts

Goal:

- Add owner/admin/staff and membership/cafe summaries to `packages/backend-contract`.

Stop when:

- Contract types compile.
- Existing admin auth responses remain compatible or have a documented migration path.

Verify:

- Run backend-contract tests and typecheck.

### Milestone 02B: Load Memberships During Login

Goal:

- Return active cafe memberships after successful login.

Stop when:

- Login response includes available cafes and roles.
- Inactive memberships are excluded.

Verify:

- Tests cover one-cafe, multi-cafe, and no-active-membership cases.

### Milestone 02C: Add Active Cafe Selection

Goal:

- Let the frontend choose or remember the active cafe.

Stop when:

- Single-cafe users enter the app without extra friction.
- Multi-cafe users have a clear active cafe path.

Verify:

- Frontend session loading works after refresh and token renewal.

### Milestone 02D: Add Service Request Cafe Context

Goal:

- Attach validated cafe context to authenticated Fastify requests.

Stop when:

- Routes can read `userId`, `cafeId`, `role`, and membership state from request context.
- The service rejects cafe IDs the user is not a member of.

Verify:

- Tests prove a Cafe A user cannot select Cafe B.

### Milestone 02E: Add Role Guard Helpers

Goal:

- Centralize owner/admin/staff permission checks.

Stop when:

- Route groups can use helpers such as owner-only or owner/admin-only.
- Unauthorized role responses are consistent.

Verify:

- Tests cover representative staff, admin, and owner access.

### Milestone 02F: Preserve Session Refresh and Logout Behavior

Goal:

- Keep current-session logout semantics intact after membership-aware auth changes.

Stop when:

- Refresh still issues valid access tokens.
- Logout revokes only submitted tokens.

Verify:

- Existing auth tests pass and include multi-session coverage.

## Success Criteria

- Every authenticated admin route can access a validated `CafeRequestContext`.
- `AdminAuthContext` or its replacement includes role data from `cafe_memberships`.
- Owner, admin, and staff roles are represented in shared contract types.
- Frontend session loading understands active cafe selection.
- Backend tests prove role enforcement for representative routes.
- Ordinary logout does not invalidate other active sessions for the same admin account.
- No domain repository receives an unvalidated cafe ID from request bodies.

## Risks

- Caching auth results without membership invalidation can preserve stale permissions.
- Storing active cafe only in a client cookie can be forged unless the service revalidates it.
- Migrating roles in one big change can break every admin route at once.
- Guest table access can leak data if it resolves by table ID alone.

## Out of Scope

- Migrating every repository query to tenant scope.
- Owner settings UI.
- Subscription/license gates.
- Support console.
- Automated invites.
