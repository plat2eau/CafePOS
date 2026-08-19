# Future Multi-Location Design Note

## Purpose

This note documents the future organization/location path without adding branch support now.
CafePOS should keep `cafes` as the operational tenant until real customers need cross-location
management.

## Current Model To Preserve

- `cafes` is the tenant boundary for operations.
- Every business table remains scoped by `cafe_id`.
- Guest URLs resolve one `cafeSlug` to one cafe.
- Admin requests resolve a user membership for one active cafe context.
- Reports, exports, live events, print tokens, and support actions remain cafe-scoped by default.

These assumptions are still valid for founder-led pilots and single-location customers.

## Future Model

When multi-location demand is validated, add an account layer above cafes:

```text
organizations
  id
  name
  slug
  billing_owner_user_id
  status

organization_memberships
  organization_id
  user_id
  role
  status

cafes
  id
  organization_id
  slug
  name
  status
```

In that future model:

- organization is the commercial customer account.
- cafe is the operational location.
- a user can belong to an organization and one or more cafes.
- cafe memberships continue to decide location-level actions.
- organization memberships decide cross-location setup, billing, and reporting permissions.

## Authorization Direction

Keep current cafe authorization intact. Add organization authorization beside it only for new
cross-location routes.

Future request contexts can extend, rather than replace, the current cafe context:

```ts
type CafeRequestContext = {
  userId: string
  cafeId: string
  role: 'owner' | 'admin' | 'staff'
  membershipId: string
}

type OrganizationRequestContext = {
  userId: string
  organizationId: string
  role: 'owner' | 'admin' | 'analyst'
  membershipId: string
}
```

Do not let organization membership automatically grant cafe operational access. Cross-location
routes should explicitly decide which cafes are visible for each organization role.

## URL Direction

The current hybrid URL strategy still works:

- path-based guest URLs: `/c/[cafeSlug]/table/[tableId]`
- future cafe subdomains: `https://[cafeSlug].cafepos.in/table/[tableId]`

If organization URLs are added later, keep them separate from cafe guest URLs, for example:

```text
https://app.cafepos.in/org/[organizationSlug]/...
```

Do not overload cafe subdomains to mean organization context.

## Reporting Direction

Cross-location reports should be new routes and queries. Existing cafe reports should stay
cafe-scoped.

Future aggregate reports must:

- accept an organization context.
- resolve an explicit allowed cafe ID list.
- group by cafe/location where useful.
- preserve cafe timezone handling for location-day boundaries.
- avoid leaking one organization's cafe data into another organization's report.

## Subscription Direction

Keep current cafe subscriptions for pilots. Later, billing can move to the organization layer
while still allowing location-level entitlements where needed.

Potential future options:

- one organization subscription with per-location limits.
- per-cafe subscriptions under one organization.
- organization-wide plan with cafe-level overrides for pilots or enterprise deals.

This should be decided with real pricing requirements, not guessed now.

## Migration Path

1. Add `organizations` and `organization_memberships`.
2. Backfill one organization per existing cafe.
3. Add nullable `cafes.organization_id`.
4. Backfill every cafe and then require `organization_id`.
5. Add organization-aware support views.
6. Add organization routes only for cross-location workflows.
7. Keep existing cafe-scoped routes stable.

## Do Not Build Yet

- Branch switcher.
- Organization dashboard.
- Cross-cafe reports.
- Organization billing.
- Cafe grouping in the public guest ordering flow.
- Shared inventory across locations.

These become implementation work only after pilot customers ask for multi-location operations.
