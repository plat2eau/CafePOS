# Phase 00: Product Shell and Enterprise UX Direction

This document defines the product experience target for the signed-in SaaS app.

## Product Feel

CafePOS should feel like a calm operations console for real cafe work.

The product should be:

- fast to scan
- predictable under pressure
- dense without feeling cramped
- role-aware
- tablet-friendly
- easy to extend without one-off UI patterns

The signed-in product should not feel like a marketing page. Hero sections, decorative cards,
large promotional copy, and feature explanations do not belong inside daily POS workflows.

## App Shell

Target signed-in shell:

- left navigation on desktop
- compact bottom or drawer navigation on small screens if needed
- top context bar
- active cafe name/status
- active role
- cafe switcher when a user has multiple memberships
- connection/live sync status
- notification/sound state where relevant
- profile menu with current-session logout
- support for both current path-based cafe context and future subdomain cafe context

The existing `AdminTopNavigator` can remain during migration, but Phase 04 should move toward a
durable SaaS shell that can support more owner/admin areas.

## Navigation Areas

Recommended navigation order:

1. `Dashboard`
2. `Orders`
3. `Tables`
4. `Tabs`
5. `Purchases`
6. `Menu`
7. `Staff`
8. `Reports`
9. `Settings`
10. `Support`

Role visibility:

- Staff should see daily operations only.
- Admin should see operations, purchases, tabs, reports, menu/table management if allowed.
- Owner should see all cafe management, staff, settings, billing/license, and exports.
- Support console should not appear as a normal cafe navigation item.

## Layout Rules

- Daily operations screens prioritize live state and fast actions.
- Management screens prioritize search, filters, tables, row actions, and dialogs.
- Settings screens use clear sections and save states.
- Reports screens prioritize date filters, export actions, and stable summaries.
- Empty states should say what happened and offer the next valid action.
- Error states should be calm and actionable.
- Destructive actions require confirmation.

## Component Ownership

Follow the repo's existing UI structure:

- `app/src/components/ui/*` for low-level primitives.
- `app/src/components/*` for shared app compositions.
- `app/src/features/<feature>/*` for workflow-owned screens, hooks, dialogs, helpers, and types.

New SaaS workflows should prefer feature folders:

```text
app/src/features/cafe-settings/
app/src/features/menu-management/
app/src/features/table-management/
app/src/features/staff-management/
app/src/features/support-console/
```

## Screen Pattern

Each management workflow should aim for this shape:

1. Thin route loads auth/context and renders the feature view.
2. Feature view owns page composition.
3. Feature hook owns client state and mutations.
4. Dialog components own focused create/edit/confirm UI.
5. Helpers own validation, formatting, sorting, grouping, and payload building.

## Visual Style Direction

- Use the existing primitive system before adding new UI dependencies.
- Keep cards for repeated items, dialogs, and genuinely framed tools.
- Avoid cards inside cards.
- Use tables/lists for management-heavy data.
- Use status badges for cafe status, membership status, order status, and subscription state.
- Use icons for familiar tool actions where the existing icon approach supports it.
- Keep typography restrained inside operational screens.
- Do not use one-note palettes or decorative background effects.

## Phase 04 Readiness

Phase 04 can begin app-shell implementation when:

- auth context exposes cafe name and role
- active cafe selection exists or has a migration path
- major navigation areas are accepted
- staff/admin/owner role visibility is documented
- existing admin screens can be migrated one at a time
