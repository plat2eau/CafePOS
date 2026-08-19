Yes. I’d implement this as a **usage-based plan architecture**, rather than scattering random `if (plan === "starter")` checks throughout the codebase.

The goal should be:

> **OrderDesk plans define limits + feature entitlements centrally, and every relevant action checks those entitlements before executing.**

## Phase 0 — Finalize the commercial model

Before coding, define exactly what each plan controls.

I’d start with:

| Resource | Starter | Standard | Pro |
| --- | ---: | ---: | ---: |
| Original price/month | Rs 849 | Rs 1,349 | Rs 2,149 |
| Launch price/month | Rs 559 | Rs 899 | Rs 1,449 |
| Yearly price | Rs 5,599 | Rs 8,899 | Rs 14,499 |
| Service sessions/month | 500 | 2,000 | 5,000 |
| Grace limit | 600 | 2,400 | 6,000 |
| Active tables | 10 | 30 | 100 |
| Staff | 3 | 10 | 25 |
| Active menu items | 100 | 300 | 1,000 |
| Active categories | 20 | 50 | 150 |
| QR ordering | Included | Included | Included |
| POS and billing | Included | Included | Included |
| Basic reports | Included | Included | Included |
| CSV exports | Not included | Included | Included |

For **purchases**, I'd probably limit functionality/features rather than number of records.

---

# Phase 1 — Prerequisites

These need to exist **before paid plans can actually be enforced**.

### 1. Plan definition system

Create something centrally like:

```ts
Plan {
  id: "starter",
  limits: {
    monthlyServiceSessions: 500,
    activeItems: 100,
    activeCategories: 20,
    activeTables: 10,
    staff: 3
  },
  features: {
    basicReports: true,
    csvExports: false,
    purchaseTracking: true,
    tabs: true
  }
}
```

This becomes the single source of truth.

Don't duplicate these numbers in frontend/backend/database code.

---

### 2. Tenant subscription history

Every cafe needs append-only subscription rows. The current subscription is the newest row for the
cafe; older rows form history and are treated as ended when the next row starts.

Every café needs something like:

```ts
TenantSubscription {
  id
  tenantId
  planId
  status
  billingCycleStart
  billingCycleEnd
  trialEndsAt
}
```

Possible statuses:

`trial`
`active`
`past_due`
`cancelled`
`suspended`

---

### 3. Usage tracking system

This is one of the biggest prerequisites.

You need to reliably answer:

> How many service sessions has this café created this billing month?

For example:

```ts
TenantUsage {
  tenantId
  period
  serviceSessionCount
}
```

An order-plan unit means one table session or one out-order session created in the billing period:

* table service session = one `table_sessions` row
* out-order session = one `out_checks` row
* extra submitted orders inside an existing table session or out check do not consume another unit

Although you can initially calculate it from `table_sessions` plus `out_checks`, eventually I'd keep aggregated usage counters for performance.

---

# Phase 2 — Build the limit engine

This is the important architectural piece.

Instead of:

```ts
if (tenant.plan === "starter" && items.length >= 100)
```

everywhere, build:

```ts
canPerform(
  tenantId,
  "CREATE_MENU_ITEM"
)
```

or:

```ts
checkLimit(
  tenantId,
  "activeItems"
)
```

It could return:

```ts
{
  allowed: false,
  current: 100,
  limit: 100,
  reason: "PLAN_LIMIT_REACHED"
}
```

Then every part of OrderDesk uses the same system.

---

# Phase 3 — Resource limits

Implement them one by one.

### Priority 1 — Service session limit

This should be your first one.

Prerequisites:

* monthly billing period calculation
* tenant-level service-session counter
* session source doesn't matter: POS/QR/etc.
* soft-limit behaviour
* usage warnings

Important:

**Never suddenly stop a café from opening a service session during service.**

I'd implement:

`0–80%` → nothing
`80%` → warning
`90%` → stronger warning
`100%` → grace usage
`110–120%` → require upgrade

You could eventually charge overage instead.

---

### Priority 2 — Active tables

Very straightforward.

Count only:

```text
status = ACTIVE
```

So they can archive tables instead of deleting them.

Starter reaches 10:

> You've reached your 10 active table limit. Archive an existing table or upgrade.

---

### Priority 3 — Active menu items

Same approach.

Don't limit total DB rows.

Instead:

> **100 active menu items**

Archived items remain stored forever.

This is much better than forcing deletion.

---

### Priority 4 — Active categories

Same architecture.

But keep limits generous.

Something like:

Starter: 20
Standard: 50
Pro: 100+

A normal café will almost never hit it.

---

### Priority 5 — Staff accounts

Count **active users assigned to the tenant**.

Again:

Deactivate → frees a slot.

Don't require deleting historical staff records.

---

# Phase 4 — Feature entitlements

After resource limits work, add feature gates.

Example:

```ts
hasFeature(tenantId, "CSV_EXPORTS")
```

V1 should only expose feature gates for workflows that exist in the app:

- Basic reports
- CSV exports
- Purchase tracking
- Tabs

Future capabilities such as multi-outlet management, native printer bridges, advanced analytics,
API access, and integrations should stay in roadmap docs until their product workflows are built.

This gives you **two pricing dimensions**:

### Usage limits

How large is your café?

### Feature limits

How sophisticated are your requirements?

That's much better than using only one.

---

# Phase 5 — Frontend UX

Don't make users discover limits through errors.

Show usage inside Settings → Plan.

For example:

```text
Standard Plan

Service sessions
1,482 / 2,000

Tables
18 / 30

Menu Items
146 / 300

Staff
6 / 10
```

Progress bars would work well here.

Also show warnings close to the relevant action.

For example when creating the 100th menu item:

> You're using 100 of 100 Starter menu items.

**Archive an item** | **Upgrade**

---

# Phase 6 — Upgrade flow

Initially you don't need complex automated billing.

You could have:

> Upgrade Plan

→ WhatsApp/contact/orderdesk sales

and manually change:

```text
starter → standard
```

Payment gateway integration is a future improvement, not part of the current implementation track.
For now, plan changes stay support-led and manually recorded.

When customer volume justifies it, integrate a billing provider.

For India I'd eventually support:

* UPI
* cards
* recurring subscriptions
* annual billing
* invoices/GST

But I would **not let payment integration block launching the plan system**.

---

# Phase 7 — Admin controls

Build yourself a super-admin screen.

You should be able to see:

```text
Cheekoo's Cafe
Plan: Standard

Orders: 1482 / 2000
Items: 146 / 300
Tables: 18 / 30
Staff: 6 / 10
```

And actions:

**Change plan**

**Override limit**

**Extend trial**

**Add complimentary service sessions**

**Suspend tenant**

**Reset usage**

This will save you enormous operational pain.

---

# Phase 8 — Limit overrides

Build this from the beginning.

Don't hardcode:

> Starter always = 500.

Allow:

```ts
TenantLimitOverride {
    tenantId
    resource
    limit
    expiresAt?
}
```

So you can tell a customer:

> I'll give you 750 service sessions/month for the next three months.

without inventing a new plan.

Very useful for sales.

---

# Phase 9 — Protection / fair-use limits

Separately implement **system safety limits**.

These are NOT pricing limits.

For example:

```text
Max menu items stored: 5,000
Max categories: 500
Max tables: 1,000
Max request rate: X/min
Max uploads: X GB
```

Normal customers should never hit these.

They exist to prevent bugs/abuse.

---

# Recommended implementation order

I would build it in this order:

1. **Central Plan configuration**
2. **Tenant subscription table**
3. **Usage tracking**
4. **Generic `checkLimit()` service**
5. **Monthly service-session limits**
6. **Active menu-item limits**
7. **Active-table limits**
8. **Staff limits**
9. **Category limits**
10. **Frontend usage dashboard**
11. **Warnings + upgrade UX**
12. **Feature entitlement system**
13. **Admin overrides**
14. **Trials**
15. **Owner onboarding checklist** — implemented as an owner account checklist backed by real cafe setup state and visible in support details
16. **Payment/billing integration** — future improvement
17. **Automated upgrades/downgrades** — future improvement

### The architectural rule I'd enforce

Every backend mutation should effectively follow:

```text
Authenticate
↓
Resolve tenant
↓
Check subscription
↓
Check feature entitlement
↓
Check usage/resource limit
↓
Perform operation
↓
Update usage
```

And **the backend must be the authority**.

Frontend checks are just UX. A user shouldn't be able to bypass a plan limit by directly calling your API.

This architecture also sets you up nicely later for trials, coupons, enterprise custom plans, promotional limits and per-customer overrides without rewriting OrderDesk.
