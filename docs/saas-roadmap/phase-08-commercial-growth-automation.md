# Phase 08: Commercial Growth Automation

## Goal

Reduce founder/manual work after the product has tenant isolation, owner operations, commercial
controls, and production trust basics.

This phase helps CafePOS move from controlled local sales to a repeatable SaaS motion.

## Billing Automation

Payment gateway work is intentionally deferred as a future improvement. Do not implement Razorpay,
Stripe, checkout, payment links, or billing webhooks until the product is ready to move beyond
manual support-led subscriptions.

Recommended payment order:

1. Razorpay for India-focused subscriptions.
2. Stripe later if international customers need it.

Billing workflows:

- plan selection
- checkout/payment link
- payment success webhook
- payment failure webhook
- subscription renewal
- invoice/receipt metadata
- grace period handling
- automatic transition to `past_due`
- automatic transition to `disabled` after policy window

Billing webhooks must be idempotent and audited.

## Trial and Demo Automation

Add controlled self-service flows:

- request demo
- create demo cafe automatically
- seed demo menu/tables/data
- expire trial
- convert trial to paid
- notify owner before expiration

The public demo should never share mutable data between prospects.

## Onboarding Checklist

Add an owner-facing checklist:

- cafe profile
- tables
- menu categories
- menu items
- staff
- receipt settings
- payment/tax settings
- printer setup
- first test order

Use this as both product guidance and support visibility.

## Customer Success Notes

Enhance support console with:

- customer notes
- onboarding status
- hardware setup status
- last contacted date
- renewal risk flag
- internal owner assignment if needed

Keep this lightweight until customer volume proves a need for deeper CRM workflows.

## Landing and Lead Capture

If not already complete:

- public landing page
- contact/demo request form
- pricing placeholder or contact-for-pricing
- simple lead inbox/storage
- demo account access path

This should remain separate from the signed-in operations UI.

## Multi-Location Readiness

Do not build branch/multi-location support until real demand appears. However, avoid decisions
that make it impossible later.

Future model direction:

- `organization`: commercial customer account.
- `cafe` or `location`: operational tenant/location.
- user can belong to organization and one or more cafes.
- reports can later aggregate across cafes with explicit permissions.

For now, keep cafe as the operational tenant and avoid cross-cafe reporting unless explicitly
designed.

## Test Strategy

- Webhook idempotency tests.
- Payment success/failure state transition tests.
- Trial expiration tests.
- Demo cafe isolation tests.
- Onboarding checklist completion tests.
- Support note permission tests.

## Medium-Reasoning Milestones

### Milestone 08A: Public Lead Capture

Goal:

- Add a simple demo/contact request flow.

Stop when:

- Leads are stored or delivered somewhere reliable.
- The public page is separate from the signed-in operations UI.

Verify:

- Submit a test lead and confirm it can be reviewed.

### Milestone 08B: Automated Demo Cafe Creation

Goal:

- Create isolated demo cafes automatically.

Stop when:

- Each prospect/demo gets separate tenant data.
- Demo data can expire or be cleaned up.

Verify:

- Tests prove one demo cafe cannot see another demo cafe.

### Milestone 08C: Trial Lifecycle

Goal:

- Add trial start, expiration, warning, and conversion states.

Stop when:

- Trial cafes move through documented statuses without manual SQL.

Verify:

- Tests cover active trial, expiring trial, expired trial, and converted trial.

### Milestone 08D: Razorpay Billing Webhooks

Goal:

- Future improvement: automate subscription state updates from Razorpay after manual pilots prove
  the billing motion.

Stop when:

- Payment success/failure webhooks are verified, idempotent, and audited.

Verify:

- Tests replay duplicate webhooks and confirm state changes only once.

### Milestone 08E: Owner Onboarding Checklist

Goal:

- Guide owners through first setup.

Stop when:

- Checklist tracks cafe profile, tables, menu, staff, receipt settings, payment/tax settings,
  printer setup, and first test order.

Verify:

- Tests cover checklist completion from real product state.

Current implementation:

- Owner account responses include a checklist computed from cafe settings, tables, menu,
  staff, receipt/payment/tax settings, and order history.
- Support cafe detail responses expose the same checklist for lightweight onboarding visibility.

### Milestone 08F: Customer Success Notes

Goal:

- Give support a lightweight place to track customer status.

Stop when:

- Support can add notes, onboarding status, hardware status, and renewal risk.

Verify:

- Permission tests prove only support users can manage internal notes.

Current implementation:

- Support detail responses include lightweight customer success metadata for notes,
  onboarding status, hardware setup status, last contacted time, renewal risk, and internal owner.
- Support-only PATCH updates this metadata and writes an audit event.

### Milestone 08G: Multi-Location Design Note

Goal:

- Document the future organization/location model without building it.
- Artifact: [Future Multi-Location Design Note](phase-08/multi-location-design-note.md).

Stop when:

- The future path is clear and current cafe-as-tenant decisions are still valid.

Verify:

- Review schema and auth assumptions for future extension points.

Current implementation:

- Future organization/location model, authorization direction, URL direction, reporting direction,
  subscription options, migration path, and explicit non-goals are documented.

## Success Criteria

- A prospect can request or start a demo without developer intervention.
- A trial cafe can convert to paid through support-led controls until billing automation is approved.
- Future billing webhooks update subscription state idempotently.
- Failed payment transitions are visible to owner/support.
- Onboarding checklist guides a new owner through first useful setup and is visible to support.
- Support console shows customer status and notes through support-only endpoints.
- Demo/trial cafes remain tenant-isolated.
- Multi-location support has a documented future path but is not prematurely built.

## Risks

- Automated billing before product trust can amplify support issues.
- Shared demo data can leak prospect activity if each demo is not isolated.
- Building multi-location too early can complicate every query and UI.
- Webhook handling without idempotency can double-apply subscription changes.

## Out of Scope

- Offline-first sync.
- Deep CRM replacement.
- International tax complexity unless customers require it.
- Branch support implementation before validated demand.
