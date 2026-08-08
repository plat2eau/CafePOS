# Phase 00: Foundation and Design Direction

Status: Completed on 2026-07-24.

## Goal

Prepare CafePOS for serious SaaS implementation before invasive tenant and auth changes begin.
This phase should remove obvious trust risks, define the product style, and create enough
architecture clarity that later phases move quickly.

## Why This Phase Exists

The current app already has useful foundations: a Next.js frontend, a Fastify backend service,
service-owned migrations, domain repositories, live events, and shared contract schemas.

The risky part is not framework choice. The risky part is crossing from a single-cafe app to a
multi-cafe hosted product without first deciding how tenants, URLs, roles, settings, deployment,
and UI conventions should work.

## Current State Observations

- Business tables are global today. `tables`, `menu_items`, orders, tabs, purchases, and reports
  do not yet carry tenant ownership.
- Admin identity exists, but role is currently tied directly to `admin_users` instead of a
  cafe membership.
- Customer table pages are currently shaped around `/table/[tableId]`, which does not identify a
  cafe tenant.
- The UI has reusable primitives and feature folders, but the SaaS information architecture is
  not yet expressed as a product shell.
- Environment examples exist, but production/staging separation and secret rotation are not yet
  formalized in repo docs.

## Workstreams

### 1. Security and Environment Baseline

- Inventory all required environment variables for `app`, `service`, database access, printing,
  deployment, and future billing integrations.
- Rotate any credentials that have ever been committed, shared, or used in an unsafe context.
- Define separate environment names:
  - `development`
  - `staging`
  - `production`
- Document which variables belong to each environment.
- Decide where production secrets will live in the deployment platform.
- Add a manual production change checklist before the first real customer.

### 2. SaaS Architecture Decisions

Create short architecture notes or ADRs for:

- Tenant URL strategy.
- Cafe identity and membership model.
- Auth/session model.
- Public guest table access model.
- Deployment topology.
- Support-console access model.
- Print/hardware integration boundary.

Recommended tenant URL direction:

- Authenticated owner/admin app: `/admin/...` with active cafe resolved from session and
  membership. During the Vercel transition, `/c/[cafeSlug]/admin/...` may also be used when an
  explicit cafe path is helpful.
- Guest ordering while using the Vercel app URL: `/c/[cafeSlug]/table/[tableId]`.
- Guest ordering after wildcard cafe domains are configured: `https://[cafeSlug].cafepos.in/table/[tableId]`.
- Legacy `/table/[tableId]`: keep only as a local/demo compatibility route or redirect path.

### 3. Product Design Direction

Define the product style before creating owner settings, staff management, subscriptions, and
support workflows.

CafePOS should feel like an enterprise operations tool:

- Calm, high-contrast surfaces.
- Dense but readable layouts.
- Clear hierarchy between active operations, management, reporting, and account settings.
- Tables and lists optimized for scanning and repeated action.
- Dialogs for focused mutations.
- Status badges for operational state.
- Icons in tool buttons where the action is familiar.
- No marketing-style hero sections inside the signed-in product.

Core app shell direction:

- Left navigation for major areas.
- Top bar with cafe switcher, current role, sync/connection state, and profile menu.
- Main content with workflow-specific controls.
- Settings and support areas separated from daily operations.
- Mobile/tablet layouts that keep POS actions reachable without hiding critical state.

### 4. Maintainability Direction

- Keep route files thin.
- Keep server actions thin.
- Move multi-step business workflows into service/domain functions.
- Keep shared contracts in `packages/backend-contract`.
- Keep UI workflow state inside feature hooks.
- Extract dialogs, tables, rails, charts, and repeated panels.
- Add pure helper tests where tenant scoping, pricing, totals, or role logic is extracted.

### 5. Demo Cafe Strategy

Create a professional demo cafe plan that can later be backed by seeds:

- Realistic cafe name, address, phone, tax/payment details, and receipt header.
- Menu categories that look like a real cafe, not placeholder data.
- Several tables with QR-friendly IDs.
- Example active orders, closed sessions, purchases, tabs, and reports.
- One owner, one admin, and one staff user.

## Implementation Order

1. Add this roadmap folder.
2. Add environment and secret inventory docs.
3. Decide tenant URL and auth context direction.
4. Sketch the SaaS app shell and navigation inventory.
5. Prepare the demo cafe seed requirements.
6. Only then begin Phase 01 migrations.

## Implementation Artifacts

- [Environment and Secret Inventory](phase-00/environment-and-secret-inventory.md)
- [Architecture Decisions](phase-00/architecture-decisions.md)
- [Product Shell and Enterprise UX Direction](phase-00/product-shell-direction.md)
- [Demo Cafe Plan](phase-00/demo-cafe-plan.md)
- [Production Change Checklist](phase-00/production-change-checklist.md)

## Medium-Reasoning Milestones

### Milestone 00A: Environment and Secret Inventory

Goal:

- List every environment variable used by `app`, `service`, database access, print tokens, and
  deployment.

Stop when:

- Each variable has an owner, environment, example value, and secret/non-secret classification.
- `.env.example` files contain no real credentials.

Verify:

- Review `app/.env.example`, `service/.env.example`, and deployment notes.

### Milestone 00B: Tenant URL Decision

Goal:

- Decide the final URL shape for admin and guest/table flows.

Stop when:

- Admin cafe selection and guest table URLs are documented.
- Legacy `/table/[tableId]` behavior is documented as redirect, compatibility, or local-only.

Verify:

- Confirm Phase 01 and Phase 02 can implement against the chosen URL model without guessing.

### Milestone 00C: Auth and Session Decision

Goal:

- Document how users, memberships, active cafe selection, refresh, and logout will work.

Stop when:

- Owner/admin/staff roles have a source of truth.
- Ordinary logout is confirmed to revoke only the current session.

Verify:

- Check the design against repo rule 21 for auth/session behavior.

### Milestone 00D: Product Shell Direction

Goal:

- Define the signed-in SaaS navigation and enterprise UI style.

Stop when:

- Major product areas, app chrome, role-aware navigation, and mobile/tablet expectations are
  written down.

Verify:

- Confirm Phase 04 can build screens from this direction without a visual redesign debate.

### Milestone 00E: Demo Cafe Plan

Goal:

- Define realistic demo cafe data.

Stop when:

- Demo cafe name, settings, users, menu, tables, orders, purchases, tabs, and reports are listed.

Verify:

- Confirm Phase 01 seeds and Phase 05 provisioning can reuse this plan.

## Success Criteria

- There is a documented tenant URL strategy that handles both admin and guest/table access.
- The tenant URL strategy supports current Vercel path-based cafe slugs and future cafe
  subdomains.
- There is a documented auth model that preserves current-session logout behavior.
- All known secrets and environment variables have an owner and target environment.
- Any exposed or risky credentials have been rotated outside the repo.
- The signed-in SaaS app shell direction is clear enough for implementation.
- The demo cafe data requirements are documented.
- The team can explain where tenant isolation will be enforced before writing Phase 01 code.

## Completion Notes

Phase 00 is complete.

Completed artifacts:

- Environment and secret inventory.
- Architecture decisions.
- Product shell and enterprise UX direction.
- Demo cafe plan.
- Production change checklist.
- Repo-level agent instruction wiring in `Agents.md`.
- Safe placeholder replacement for `PRINT_TOKEN_SECRET` in `app/.env.example`.

Known follow-up:

- Rotate `PRINT_TOKEN_SECRET` in any real environment if the previous example value was copied.
- Build or replace the public root page as a later product/brand slice.
- Begin Phase 01 with the documented hybrid tenant URL strategy and explicit tenant provisioning path.

## Verification

- Run `git status --short` and confirm only intentional planning/documentation changes exist.
- Confirm `.env.example` files do not contain real secrets.
- Run `npm run typecheck` and `npm run lint` only if code/config changes are made.

## Risks

- Starting schema migration before choosing public tenant URLs can create rework in guest ordering.
- Treating the design system as a visual polish task can lead to inconsistent owner/admin/support
  workflows later.
- Leaving environment and secret hygiene until production can damage trust during demos.

## Out of Scope

- Full multi-tenant schema migration.
- Role enforcement implementation.
- Subscription enforcement.
- Native Windows or Android work.
- Automated billing.
