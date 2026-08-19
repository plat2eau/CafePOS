# CafePOS SaaS Implementation Roadmap

This folder turns `long_term_plan.md` into implementation phases that can be worked, reviewed,
and verified independently. The roadmap assumes the current monorepo shape:

- `app`: Next.js application and frontend/API facade.
- `service`: Fastify backend service, domain repositories, migrations, seeds, and live events.
- `packages/backend-contract`: shared Zod schemas and TypeScript API contracts.

The main product shift is from a single-cafe POS to a hosted SaaS platform where every
business workflow is scoped to one cafe tenant.

## Enterprise Design Principles

1. Tenant isolation is a platform invariant.
   Every backend workflow receives an explicit cafe context. Frontend filtering is never a
   security boundary.

2. Auth resolves a stable request context.
   Authenticated requests should resolve `userId`, `cafeId`, `role`, and membership status
   before domain logic runs.

3. Routes stay thin.
   Fastify routes parse, authenticate, authorize, and call domain workflows. SQL and business
   decisions stay in domain repositories/services.

4. UI screens are operational workbenches.
   The SaaS app should be dense, calm, scannable, and fast for repeated use. Avoid marketing
   composition inside the product.

5. Design system choices are intentional.
   Navigation, tables, forms, dialogs, empty states, status badges, destructive actions,
   loading states, and error states should feel consistent across admin, owner, and support
   workflows.

6. Every new workflow has a natural owner.
   Follow the repo rule of extracting workflows into feature folders once state, effects,
   mutations, dialogs, or repeated sections appear.

7. Shared contracts stay explicit.
   Public request/response schemas live in `packages/backend-contract`; implementation details
   stay behind service domains.

8. Operability is built alongside features.
   Logs, request IDs, tenant IDs, audit trails, limits, and recovery procedures are part of
   the SaaS feature, not cleanup tasks.

## Phase Order

| Phase | File | Goal |
| --- | --- | --- |
| GTM V1 | [GTM V1 Scope](gtm-v1-scope.md) | Release scope for first founder-led paid pilots before growth automation. |
| Summary | [Phases and Features](phases-and-features.md) | Quick feature map across the full roadmap. |
| 00 | [Foundation and Design Direction](phase-00-foundation-and-design-direction.md) | Completed: professional operating, product, and design foundations before larger SaaS changes. |
| 01 | [Tenant Data Model](phase-01-tenant-data-model.md) | Add cafes, memberships, settings, tenant keys, migrations, and seed strategy. |
| 02 | [Identity, Roles, and Request Context](phase-02-identity-roles-request-context.md) | Make every authenticated request resolve user, cafe, role, and membership state. |
| 03 | [Tenant-Scoped Domain Migration](phase-03-tenant-scoped-domain-migration.md) | Move all domain reads, writes, live events, and caches behind tenant-aware workflows. |
| 04 | [Enterprise Product UX and Owner Operations](phase-04-enterprise-product-ux-owner-operations.md) | Make the app intuitive for owners/admins through self-service settings, menu, tables, and staff workflows. |
| 05 | [Provisioning, Subscriptions, and Limits](phase-05-provisioning-subscriptions-limits.md) | Enable controlled paid pilots with manual provisioning, license states, entitlements, and resource protection. |
| 06 | [Production Trust Layer](phase-06-production-trust-layer.md) | Add monitoring, audit logs, backups, reporting, exports, and performance hardening. |
| 07 | [Native Hardware Enablement](phase-07-native-hardware-enablement.md) | Add Windows and Android wrappers for printing and hardware workflows. |
| 08 | [Commercial Growth Automation](phase-08-commercial-growth-automation.md) | Automate billing, trials, onboarding, customer success, and later multi-location support. |

Maintenance reference: [Legacy Support Inventory](legacy-support-inventory.md) tracks active
compatibility paths and retired schema support that should not quietly become permanent surface.

## Recommended Starting Slice

Start with Phase 00 and Phase 01 together in a short architecture sprint:

- Inventory secrets, environments, current deployment assumptions, and committed configuration.
- Decide public tenant URL strategy before touching table routes.
- Keep tenant context explicit in development, tests, and production workflows.
- Add tenant model tests before migrating every repository.
- Create the first SaaS app shell/navigation draft so backend changes are aimed at real workflows.

The first implementation milestone should be:

- Development data is created through explicit cafe provisioning.
- Business tables have `cafe_id` columns and tenant-safe indexes.
- Guest and admin flows resolve a deliberate cafe context instead of falling back to a built-in cafe.
- The next phase can add request-context resolution without redesigning the schema again.

## Medium-Reasoning Mode

Each phase document now includes a `Medium-Reasoning Milestones` section. Treat each milestone as
one focused ticket or pull request. A milestone should have a narrow goal, a clear stop point, and
verification before moving on.

Default workflow:

1. Keep the extension reasoning switch on Medium.
2. Pick one milestone.
3. Implement only that milestone.
4. Run targeted tests plus `npm run typecheck` and `npm run lint` for code changes.
5. Switch to High or Very High only for architecture reviews, security reviews, billing/webhook
   design, or native bridge security.
