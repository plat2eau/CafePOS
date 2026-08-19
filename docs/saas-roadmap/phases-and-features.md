# CafePOS SaaS Phases and Features

This document is the quick feature map for the SaaS roadmap. The detailed implementation notes,
risks, tests, and success criteria live in the separate phase documents in this folder.

## Phase Overview

| Phase | Name | Primary Outcome |
| --- | --- | --- |
| 00 | Foundation and Design Direction | Completed: clear SaaS architecture, product style, environment hygiene, and demo direction. |
| 01 | Tenant Data Model | Database supports multiple cafes through tenant-owned business data. |
| 02 | Identity, Roles, and Request Context | Every authenticated request resolves user, cafe, role, and membership state. |
| 03 | Tenant-Scoped Domain Migration | Core product workflows are safely isolated per cafe. |
| 04 | Enterprise Product UX and Owner Operations | Owners/admins can manage the cafe without developer or SQL intervention. |
| 05 | Provisioning, Subscriptions, and Limits | Cafe onboarding, manual license gates, and resource protection support paid pilots. |
| 06 | Production Trust Layer | Monitoring, audit logs, backups, reports, exports, and performance hardening. |
| 07 | Native Hardware Enablement | Windows and Android wrappers support printers and counter/tablet workflows. |
| 08 | Commercial Growth Automation | Billing, trials, onboarding, demo automation, and customer success workflows. |

## Phase 00: Foundation and Design Direction

Features:

- Secret and environment inventory.
- Development, staging, and production environment plan.
- Tenant URL strategy.
- Current Vercel path-based cafe slug support.
- Future cafe subdomain support.
- Auth/session architecture decision.
- Public guest table access strategy.
- Enterprise product UI direction.
- SaaS app shell/navigation direction.
- Demo cafe data plan.
- Production change checklist.

Deliverable:

- The team knows exactly how CafePOS will become a multi-tenant SaaS before schema and auth work begin.

## Phase 01: Tenant Data Model

Features:

- `cafes` table.
- `cafe_settings` table.
- `cafe_memberships` table.
- `cafe_id` on all business tables.
- Explicit cafe provisioning for development and pilot data.
- Tenant-local unique indexes.
- Tenant-aware foreign keys where practical.
- Updated seeds and config sync.
- Duplicate table IDs across cafes.
- Duplicate customer phones across cafes.

Deliverable:

- The database can safely hold multiple cafes while product flows resolve an explicit cafe context.

## Phase 02: Identity, Roles, and Request Context

Features:

- Owner/admin/staff role model.
- Membership-based authorization.
- Tenant-aware admin auth context.
- Active cafe selection.
- Backend role guards.
- Public cafe/table resolution for guest ordering.
- Session refresh/logout behavior preserved.
- Shared contract updates for roles, memberships, and cafe context.

Deliverable:

- Backend routes know who the user is, which cafe they are acting inside, and what they are allowed to do.

## Phase 03: Tenant-Scoped Domain Migration

Features:

- Tenant-scoped menu and table reads.
- Tenant-scoped guest table sessions.
- Tenant-scoped order placement.
- Tenant-scoped admin overview.
- Tenant-scoped admin order mutations.
- Tenant-scoped tabs and out checks.
- Tenant-scoped purchases.
- Tenant-scoped dashboard/reporting queries.
- Tenant-aware live events.
- Tenant-aware cache keys.
- Tenant-aware print/live tickets.
- Tenant isolation integration tests.

Deliverable:

- Cafe A cannot read, mutate, receive live updates for, or print Cafe B data through product endpoints.

## Phase 04: Enterprise Product UX and Owner Operations

Features:

- Durable SaaS admin shell.
- Cafe switcher/status in app chrome.
- Role-aware navigation.
- Cafe settings management.
- Menu category management.
- Menu item management.
- Table management.
- QR/table path visibility.
- Staff invitation.
- Staff role changes.
- Staff deactivation.
- Shared management table/form/dialog patterns.
- Consistent loading, empty, error, and disabled states.

Deliverable:

- Owners/admins can operate and configure their cafe from the product UI without manual database work.

## Phase 05: Provisioning, Subscriptions, and Limits

Features:

- Internal cafe provisioning workflow.
- Create cafe.
- Create or attach owner account.
- Seed default settings, menu, and tables.
- Activate/deactivate cafe.
- Manual subscription statuses.
- Basic plans and entitlements.
- Staff/table/menu/order limits.
- Tenant-aware HTTP rate limits.
- Tenant-aware WebSocket limits.
- Usage counters.
- Disabled and past-due product states.
- Minimal support console.

Deliverable:

- CafePOS can onboard and control early paid pilots safely without automated billing.

## Phase 06: Production Trust Layer

Features:

- Backend error monitoring.
- Frontend error monitoring.
- Failed API call visibility.
- Slow route visibility.
- Structured logs with request/cafe/user context.
- Audit logs for important actions.
- Daily sales reports.
- Item sales reports.
- Order CSV export.
- Purchase CSV export.
- Tab/outstanding export.
- Daily backups.
- Restore process.
- Production migration checklist.
- Tenant-scoped performance indexes.
- Slow query review.
- Enhanced support console.

Deliverable:

- The SaaS feels reliable, supportable, recoverable, and credible for customers beyond friendly pilots.

## Phase 07: Native Hardware Enablement

Features:

- Windows Tauri/WebView2 wrapper.
- Hosted app loaded inside native window.
- Secure native print bridge.
- Receipt printing.
- KOT printing.
- Printer discovery.
- Local printer settings.
- ESC/POS profile settings.
- Paper width settings.
- Cash drawer support where available.
- Android Capacitor wrapper.
- Bluetooth printer connection.
- USB printer connection where supported.
- Android permission handling.
- Browser print fallback when bridge is unavailable.

Deliverable:

- CafePOS can be sold as a hardware-enabled counter/tablet setup without rewriting the product as native apps.

## Phase 08: Commercial Growth Automation

Features:

- Razorpay billing as a future improvement.
- Stripe later if needed as a future improvement.
- Billing webhooks after payment integration is approved.
- Subscription renewal automation.
- Payment failure handling.
- Trial/demo request flow.
- Automatic demo cafe creation.
- Trial expiration.
- Trial-to-paid conversion.
- Owner onboarding checklist.
- Customer success notes.
- Lightweight lead capture.
- Future multi-location architecture path.

Deliverable:

- CafePOS can scale beyond founder-led onboarding while keeping tenant isolation and operational control intact.

## Fast Pilot Path

For the fastest safe route to early customers, prioritize:

1. Phase 00 architecture decisions.
2. Phase 01 tenant database foundation.
3. Phase 02 request context and roles.
4. Phase 03 tenant-scoped menu, tables, sessions, orders, tabs, and purchases.
5. A narrow Phase 04 owner setup UI.
6. A narrow Phase 05 manual provisioning and cafe status gate.

Defer:

- automated billing
- advanced exports
- full support console
- native wrappers
- self-service signup
- multi-location support
