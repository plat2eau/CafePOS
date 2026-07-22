# CafePOS Long-Term SaaS Plan

## Summary

Build CafePOS in staged releases so revenue can start early while the product becomes progressively more professional and trustworthy.

The core strategy is:

- Build one hosted SaaS app with one backend and one shared Postgres database.
- Use strict `cafe_id` tenant isolation for every cafe.
- Start selling through founder-led onboarding before everything is automated.
- Add native Windows and Android apps as hardware-enabling wrappers around the hosted web app.

Aggressive target timeline:

- Week 1-2: pilot-ready SaaS.
- Week 3-4: paid early-customer version.
- Week 5-7: professional trust layer.
- Week 8-12: native Windows/Android hardware apps and broader sales readiness.

## Phase 0: Immediate Professional Foundation

Goal: remove anything that would damage trust before demos or pilots.

- Rotate exposed database/service credentials and move all secrets to managed environment variables.
- Create separate `development`, `staging`, and `production` environments.
- Set up production domains:
  - `app.cafepos.com`
  - `api.cafepos.com`
  - `staging-app.cafepos.com`
  - `staging-api.cafepos.com`
- Add a simple public-facing brand surface:
  - landing page
  - contact/demo request form
  - pricing placeholder or "Contact for pricing"
- Create a professional demo cafe account with realistic menu, tables, orders, and reports.

## Phase 1: SaaS Core for Early Pilots

Goal: safely host multiple cafes in one system.

- Add multi-tenant data model:
  - `cafes`
  - `cafe_memberships`
  - `cafe_settings`
  - `cafe_id` on all business tables
- Update auth so every request resolves:
  - `userId`
  - `cafeId`
  - `role`
- Enforce tenant scoping in backend repositories, not just frontend UI.
- Add roles:
  - `owner`
  - `admin`
  - `staff`
- Add tenant isolation tests:
  - Cafe A cannot read Cafe B menu/orders/tables.
  - Cafe A cannot mutate Cafe B data.
  - Staff cannot perform owner/admin-only actions.
- Add basic cafe provisioning:
  - create cafe
  - create owner account
  - seed default tables/menu
  - activate/deactivate cafe manually

Revenue action after this phase:

- Start pilot sales with 1-3 friendly cafes.
- Position it as early access with founder-led setup.
- Charge a discounted monthly fee or setup fee if the cafe is serious.

## Phase 2: Sellable Product Core

Goal: make cafes able to operate without manual database edits or developer intervention.

- Add cafe settings:
  - cafe name
  - address
  - phone
  - receipt header
  - UPI/payment details
  - tax/GST fields if needed
- Polish menu and table management for cafe owners/admins.
- Add staff/user management:
  - invite user
  - change role
  - deactivate user
- Add manual subscription/license gate:
  - `trialing`
  - `active`
  - `past_due`
  - `disabled`
- Add plan-based usage limits:
  - staff users per cafe
  - active tables per cafe
  - menu items/categories per cafe
  - daily/monthly order volume soft limits
  - storage/export limits if file uploads are added later
- Add per-cafe resource protection:
  - API rate limits by cafe and by user
  - WebSocket connection limits by cafe
  - max concurrent live sessions/tickets per cafe
  - background job limits by cafe when jobs are introduced
  - alerting when a cafe approaches unusual usage
- Add backup and recovery process:
  - daily database backups
  - documented restore process
  - production migration checklist
- Add basic deployment pipeline:
  - build checks
  - typecheck/lint
  - migration execution
  - staging before production

Revenue action after this phase:

- Start charging early customers normally.
- Offer pricing around:
  - monthly SaaS fee
  - optional one-time onboarding/setup fee
  - optional hardware setup fee later
- Keep customer count controlled, around 3-10 cafes.

## Phase 3: Professional Trust Layer

Goal: make the product feel reliable, supportable, and serious.

- Add monitoring and error tracking:
  - backend errors
  - frontend errors
  - failed API calls
  - slow routes
- Add internal support console:
  - list cafes
  - view subscription status
  - view owner/admin users
  - enable/disable cafe
  - see last activity
- Add audit logs for important actions:
  - order edits
  - discounts
  - table/session closing
  - staff changes
  - menu price changes
- Add reports/export:
  - daily sales
  - item sales
  - order export CSV
  - purchase export CSV
  - tab/outstanding export
- Add performance pass:
  - indexes for tenant-scoped queries
  - slow query review
  - WebSocket sanity under multiple cafes

Revenue action after this phase:

- Sell more confidently beyond friendly cafes.
- Use demo account, landing page, and professional onboarding flow.
- Begin local outreach to cafes and restaurants.

## Phase 4: Native Windows App

Goal: make billing-counter usage feel native and support local hardware.

- Build Windows wrapper using Tauri/WebView2.
- Load hosted CafePOS app inside the native window.
- Add secure native bridge:
  - print receipt
  - print KOT
  - list configured printers
  - open cash drawer where supported
- Add local device settings:
  - receipt printer
  - kitchen printer
  - ESC/POS profile
  - paper width
  - auto-print options
- Package installer:
  - signed app later if budget allows
  - auto-start/kiosk mode optional
- Add bridge fallback:
  - if native bridge unavailable, use browser/debug print flow

Revenue action after this phase:

- Offer a higher-value counter setup package.
- Charge setup/install fee for cafes needing printers/cash drawers.

## Phase 5: Native Android App

Goal: support Android tablets and Bluetooth/USB printer workflows.

- Build Android wrapper using Capacitor.
- Load hosted CafePOS app in Android WebView.
- Add native plugin bridge:
  - Bluetooth printer connect
  - USB printer connect where supported
  - receipt print
  - KOT print
- Handle Android permissions cleanly:
  - Bluetooth
  - nearby devices
  - USB permission prompts
- Package APK for controlled distribution first.
- Add Play Store release later if needed.

Revenue action after this phase:

- Sell tablet-based CafePOS packages.
- Bundle SaaS, Android app, and printer configuration as a paid setup.

## Phase 6: Commercial Growth

Goal: reduce manual sales/admin work and scale.

- Add automated billing:
  - Razorpay first for India
  - Stripe later if needed
- Add trial/demo flow:
  - create demo cafe automatically
  - expire trial
  - convert to paid
- Add onboarding checklist:
  - cafe profile
  - tables
  - menu
  - staff
  - printer setup
- Add customer success notes in support console.
- Add branch/multi-location support only after real customer demand.

## Priority Order

1. Secrets and production hygiene
2. Multi-tenant SaaS architecture
3. Tenant-scoped auth and roles
4. Tenant-scoped backend query migration
5. Tenant isolation tests
6. Cafe provisioning/onboarding
7. Cafe settings
8. Menu/table/staff self-management
9. Manual subscription/license gate
10. Plan-based usage limits and per-cafe resource protection
11. Production deployment and backups
12. Landing page and demo cafe
13. Monitoring/error tracking
14. Support console
15. Audit logs
16. Reports/export
17. Windows native wrapper
18. Android native wrapper
19. Automated billing
20. Trial/demo automation
21. Branch/multi-location support

## Selling Milestones

- Now: start conversations, demos, and waitlist.
- After Phase 1: private pilots with friendly cafes.
- After Phase 2: first paid customers.
- After Phase 3: professional local sales push.
- After Phase 4-5: hardware-enabled premium offering.
- After Phase 6: scalable SaaS sales motion.

## Assumptions

- Use one hosted SaaS backend and one shared Postgres database with strict `cafe_id` isolation.
- Native apps are wrappers around the hosted web app, not separate product rewrites.
- Billing can be manual at first to reach revenue faster.
- Usage limits should exist before scaling beyond early customers so one cafe cannot degrade service for others.
- Offline-first sync is deferred until real customers prove the need.
