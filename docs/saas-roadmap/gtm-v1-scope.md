# CafePOS GTM V1 Scope

## Goal

Ship CafePOS as a hosted SaaS web app that can be sold and operated through founder-led pilots.

V1 should prove that a real cafe can use CafePOS daily in a browser with safe tenant isolation,
owner setup, reliable order operations, receipt/KOT printing pages, manual subscription controls,
and basic support visibility.

V1 is not the fully automated SaaS motion. Automated billing, self-service signup, demo cafe
automation, native hardware wrappers, and multi-location support should come after the first
real pilot usage validates the product.

## Release Rule

V1 is ready when a new cafe can be onboarded without manual SQL and can complete a realistic cafe
day flow from owner setup through guest ordering, admin operations, print pages, settlement, and
support/status control.

## Already Mostly Done

- Tenant-safe database foundations.
- `cafe_id` ownership on business tables.
- Tenant-local table/menu/tab uniqueness.
- Tenant-aware backend tests.
- Owner/admin/staff roles and cafe memberships.
- Active cafe context for authenticated admin requests.
- Guest table ordering with cafe/table scope.
- Admin order operations.
- Receipt and KOT token pages.
- Menu, table, staff, and cafe settings backend workflows.
- Subscription/status gates and basic entitlements.
- Basic support-console backend.
- Audit logs and some Phase 06 production-trust foundations.

## Must Ship In V1

### 1. Release Verification

Goal:

- Know exactly what is green before selling.

Stop when:

- `npm run typecheck` passes.
- `npm run lint` passes.
- Unit tests pass.
- Integration tests pass.
- E2E tests pass or every failure is classified as a non-blocker with a follow-up ticket.

Verify:

- Record the final command results in the release notes.

Current status as of 2026-07-31:

- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run test:unit`: passed, 10 files and 34 tests.
- `npm run test:integration`: passed, 22 files and 64 tests.
- `npm run test:e2e`: passed, 25 tests.

Notes:

- The first e2e run exposed stale test selectors around the current purchase management UI and
  the workspace menu label. Those tests were updated to match the present user-facing controls.
- The release verification baseline is green locally after those test fixes.
- Next GTM item: validate provisioning from scratch.

### 2. Provisioning From Scratch

Goal:

- Onboard a pilot cafe without manual SQL.

Stop when:

- One documented command/process creates or attaches the owner.
- A cafe is created with slug, name, settings, membership, starter tables, starter menu, plan, and subscription status.
- The owner can log in immediately after provisioning.

Verify:

- Run the provisioning flow against a clean local/staging database.
- Confirm the cafe appears in support-console data.

### 3. Owner Setup UX

Goal:

- Let an owner/admin configure the cafe without developer help.

Stop when owner/admin can manage:

- cafe profile
- receipt header/footer
- UPI/payment details
- tax/GST fields
- menu categories
- menu items
- tables
- staff

Verify:

- Run an owner setup smoke test on desktop and tablet width.
- Confirm empty, loading, validation, success, and error states are understandable.

### 4. Core Cafe Workflow

Goal:

- Prove the daily cafe flow works end to end.

Stop when:

- Owner logs in.
- Guest opens `/c/[cafeSlug]/table/[tableId]`.
- Guest starts or restores a table session.
- Guest places an order.
- Admin sees the order.
- Admin updates order status.
- Admin can create an order from the console.
- Receipt page opens from a valid token.
- KOT page opens from a valid token.
- Invalid print tokens are rejected.
- Settlement/out-check/tab flow works if enabled for the pilot cafe.

Verify:

- Run the full fake-cafe pilot smoke test before onboarding a real cafe.

### 5. Subscription And Status Control

Goal:

- Keep commercial control manual but reliable.

Stop when:

- Active cafes can operate normally.
- Disabled cafes cannot create new operational mutations.
- Limit-reached states show clear messages.
- Support can disable and reactivate a cafe.
- Past-due behavior is either implemented or explicitly documented as not used in V1.

Verify:

- Run status/entitlement tests.
- Manually disable/reactivate a pilot cafe in staging.

### 6. Basic Support And Debug Ability

Goal:

- Support a real cafe without database spelunking for every issue.

Stop when support can:

- list cafes
- search or identify a cafe
- view cafe status
- view subscription status
- view owner/admin/staff memberships
- disable/reactivate a cafe
- inspect recent important activity where available

Verify:

- Support-console access uses support permissions, not normal cafe membership.
- Write a short troubleshooting runbook for common pilot issues.

### 7. Production Configuration

Goal:

- Make staging/production deploys repeatable.

Stop when:

- Required environment variables are documented.
- Staging and production app/service origins are confirmed.
- CORS and cookie/session settings match the deployed origins.
- Secrets are not committed.
- `PRINT_TOKEN_SECRET`, auth secrets, database URL, and support key are present in the target environment.

Verify:

- Run the production change checklist.
- Smoke login, guest order, admin order, print pages, and support-console access in staging.

### 8. Production Trust Basics

Goal:

- Avoid flying blind during pilots.

Stop when:

- Database backup plan is documented.
- Restore process is documented.
- Error logging/monitoring is configured or the V1 fallback is explicitly documented.
- Audit logs capture important owner/admin/support actions.
- Performance indexes from Phase 06 are present.

Verify:

- Review the backup/restore runbook.
- Confirm recent audit log rows after a smoke test.

### 9. Browser Printing Guide

Goal:

- Sell without native wrappers.

Stop when docs explain:

- recommended browser
- receipt print flow
- KOT print flow
- printer paper size
- browser print settings
- known limitations

Verify:

- Print a receipt and KOT from staging using the pilot browser/printer setup.

### 10. V1 Documentation

Goal:

- Make onboarding and support repeatable.

Stop when docs exist for:

- internal cafe onboarding checklist
- owner/admin usage guide
- browser printing guide
- support troubleshooting guide
- production deploy checklist
- known V1 limitations

Verify:

- Use only the docs to onboard a fake cafe.

## Phase 08 Item Pulled Into V1

### Owner Onboarding Checklist

Goal:

- Guide the first setup and make support status obvious.

V1 checklist items:

- cafe profile
- tables
- menu categories
- menu items
- staff
- receipt settings
- payment/tax settings
- printer setup
- first test order

Current implementation:

- Owner account responses include a lightweight checklist computed from real product state.
- Support cafe detail responses expose the same checklist for onboarding visibility.

Do not block V1 on further onboarding polish unless pilot testing shows owners are getting stuck
during setup.

## Explicitly Out Of V1

- Razorpay billing automation.
- Stripe billing.
- Billing webhooks.
- Self-service signup.
- Automated demo cafe creation.
- Trial expiration automation.
- Public lead capture form.
- Customer success CRM notes.
- Multi-location support.
- Windows native wrapper.
- Android native wrapper.
- Play Store release.
- Offline mode.
- Broad hardware/printer support.

## Post-V1 Sequence

### V1.1: Onboarding And Support Polish

- Onboarding checklist polish from pilot feedback.
- Better support-console UI if support is still backend-only.
- Customer success UI polish around existing support metadata.
- Pilot-driven onboarding and hardware status refinements.

### V1.2: Lead Capture

- Public landing page.
- Demo/contact request form.
- Simple lead storage or inbox.
- Manual follow-up workflow.

### V1.3: Trial And Demo Automation

- Automatic demo cafe creation.
- Isolated demo data.
- Trial expiration.
- Trial-to-paid conversion path.

### V1.4: Razorpay Billing

- Future improvement only; do not implement a payment gateway in the current V1 track.
- Payment links or checkout.
- Payment success/failure webhooks.
- Idempotent webhook handling.
- Audited subscription transitions.
- Automatic `past_due` and `disabled` policy.

### Later: Native Hardware

- Windows wrapper first, after a pilot printer/counter setup is known.
- Android wrapper only after the tablet and printer combo is validated.

## V1 Release Checklist

- Full verification run is green.
- Provisioning creates a usable cafe from scratch.
- Owner setup flow works without manual database edits.
- Core guest/admin order flow passes a fake-cafe smoke test.
- Receipt and KOT print pages work in browser.
- Subscription/status gates work and show clear messages.
- Support can inspect and control cafe status.
- Staging smoke test passes.
- Backup/restore and deploy docs are reviewed.
- Known limitations are documented.
- First real cafe onboarding date and operator are assigned.
