# Cafe Plan Catalog

This is the curated commercial plan catalog for founder-led CafePOS pilots. It is a product and
entitlement guide, not an automated billing design. Razorpay/Stripe checkout, automated dunning,
trial expiry, and self-service upgrades remain Phase 08 work.

## Positioning

CafePOS should sell as a focused cafe operating system for one live outlet:

- guest QR ordering
- admin order desk
- KOT and receipt print pages
- table/session management
- menu, staff, purchase, and settlement workflows
- owner setup and basic support visibility

V1 should not price around features it does not yet automate, such as native printer bridges,
offline sync, self-service signup, multi-location management, or automated billing.

## Quota Terminology

The commercial "orders" quota means monthly service sessions, not individual order rows.

- A table service session is one `table_sessions` row created in the billing period.
- An out-order session is one `out_checks` row created in the billing period.
- Additional submitted orders under an existing table session or out check do not consume another
  monthly service-session unit.
- The grace threshold is computed as 120% of the monthly service-session limit and is where the
  backend starts blocking new service sessions.

The legacy `daily_order_soft_limit` columns were removed after the monthly service-session columns
became the source of truth.

## Public Plans

| Plan code | Public name | Best for | Original monthly price | Launch monthly price | Annual price | Staff users | Active tables | Active menu categories | Active menu items | Monthly service session limit | Grace/block threshold |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `starter` | Starter | Small cafes getting started with QR ordering, POS, billing, and basic reports | Rs 849 | Rs 559 | Rs 5,599 | 3 | 10 | 20 | 100 | 500 | 600 |
| `standard` | Standard | Busy and growing cafes that need more capacity and CSV exports | Rs 1,349 | Rs 899 | Rs 8,899 | 10 | 30 | 50 | 300 | 2,000 | 2,400 |
| `pro` | Pro | High-volume cafes and restaurants that need higher operational capacity | Rs 2,149 | Rs 1,449 | Rs 14,499 | 25 | 100 | 150 | 1,000 | 5,000 | 6,000 |

The launch monthly prices are discounted founder-led prices. For the first few cafes and
restaurants, the discounted price may be locked for 2 years and tracked manually in support notes
until billing automation exists.

These prices are base software subscription prices. They should leave commercial room for sales
commissions, referral fees, assisted onboarding, hardware setup, payment gateway costs, and future
value-added services without forcing an immediate plan redesign.

## Trial and Internal Plans

| Plan code | Public name | Purpose | Price | Staff users | Active tables | Active menu categories | Active menu items | Monthly service session limit |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `trial_starter` | Trial | Approved 14-day evaluation for a real cafe | Rs 0 | 5 | 20 | 12 | 80 | 100 |
| `internal_demo` | Internal Demo | Demo, QA, staging, and sales walkthrough cafes | Rs 0 | 8 | 30 | 16 | 120 | 500 |

Trial extension is a manual support decision in Phase 05. Automated trial expiry belongs to Phase
08.

## Feature Packaging

| Capability | Starter | Standard | Pro |
| --- | --- | --- | --- |
| Browser POS/admin order desk | Included | Included | Included |
| Guest QR ordering | Included | Included | Included |
| Table sessions and tabs | Included | Included | Included |
| KOT and receipt print pages | Included | Included | Included |
| Menu and table management | Included | Included | Included |
| Staff roles | Included up to limit | Included up to limit | Included up to limit |
| Purchase tracking | Included | Included | Included |
| Basic daily reports | Included | Included | Included |
| CSV exports | Not included | Included | Included |
| Support response | Business-hours chat/email | Priority business-hours | Priority onboarding and rollout help |
| Custom onboarding/import help | Not included | Limited manual help | Included by agreement |

Keep feature gates simple in V1. The primary automated limits should be resource limits, not a
maze of feature locks that makes support harder.
Do not expose future-only capabilities such as native printer bridges, advanced analytics, or
multi-location management as plan feature-access rows until their product workflows exist.

## Recommended Sales Motion

Start with two primary paid choices:

1. Starter for small shops that mostly need QR ordering, order management, KOT/receipt pages, and
   basic owner setup.
2. Standard for cafes that have a real floor, multiple staff accounts, a larger menu, and monthly
   service-session volume.

Use Pro as a founder-approved plan for high-volume single outlets, rollouts that need extra
onboarding, or customers who would otherwise demand custom operational support. Do not publish
Enterprise or multi-location pricing until Phase 08 has a documented multi-location path and real
demand.

## Commercial Margin and Commission Room

Do not sell the base plan at the absolute minimum acceptable price. Founder-led sales still need
room for:

- partner or reseller commissions
- referral payouts
- implementation or onboarding help
- seasonal discounts
- payment gateway fees
- support effort during the first month
- future bundled hardware or printer setup

Recommended guardrails:

| Plan | Original monthly price | Launch monthly price | Commission room |
| --- | ---: | ---: | --- |
| Starter | Rs 849 | Rs 559 | 10% of collected subscription |
| Standard | Rs 1,349 | Rs 899 | 15% of collected subscription |
| Pro | Rs 2,149 | Rs 1,449 | 20% of collected subscription, or a fixed deal amount |

For early pilots, prefer fixed monthly prices over per-order commissions. Cafes are sensitive to
aggregator-style cuts, and CafePOS should remain easy to explain: subscription first, no surprise
commission on normal dine-in orders.

If a deal requires commissions, use one of these structures:

- referral commission: one-time payout after the cafe pays the first invoice
- reseller commission: recurring percentage for a fixed term, such as 6 or 12 months
- implementation margin: separate setup fee for menu import, table setup, staff training, or printer
  configuration
- payment commission: only on online payments or gateway-enabled workflows, disclosed separately

Do not encode partner-specific commission rules into plan records in Phase 05. Track them in the
commercial agreement or support notes until Phase 08 introduces a billing/customer-success model.

## Upgrade and Downgrade Rules

- Upgrades can be applied immediately by support.
- Downgrades should be scheduled for the next billing period or manual renewal date.
- Subscription rows are immutable. A plan, trial, or status change inserts a new
  `cafe_subscriptions` row; the previous row is treated as ended at the newer row's `started_at`.
- A downgrade that would put the cafe over a hard resource limit should not delete data. It should
  block new creates until the cafe removes inactive staff, tables, categories, or menu items.
- Existing orders, sessions, purchases, and historical reports must remain readable after any plan
  change.
- Plan overrides should be stored as cafe-specific entitlements rather than creating one-off plan
  records for every exception.

## Implementation Mapping

Phase 05 seeds should create stable plan rows for:

- `trial_starter`
- `starter`
- `standard`
- `pro`
- `internal_demo`

The entitlement service should treat staff, table, category, and menu item limits as hard mutation
limits. Monthly service sessions should remain a soft commercial limit for V1 unless abuse or
infrastructure risk requires hard enforcement.

Plan rows should store product limits only. Commercial terms such as discounts, referral payouts,
reseller commissions, setup fees, and payment gateway fees should stay outside the entitlement model
until billing automation exists.

## Pricing Review Notes

The prices are intentionally simple and India-friendly for early pilots. They sit above ultra-low
commodity tools and below heavier restaurant platforms while CafePOS is still browser-first and
founder-led. Revisit pricing after at least three real cafes complete a full month of usage.
