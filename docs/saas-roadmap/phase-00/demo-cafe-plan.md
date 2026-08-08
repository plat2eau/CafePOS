# Phase 00: Demo Cafe Plan

This document defines the professional demo cafe data that later seeds and provisioning workflows
can create.

## Demo Cafe Identity

Suggested demo cafe:

- Name: `Cheekoo Coffee House`
- Slug: `cheekoo-coffee-house`
- Address: `12 Brigade Lane, Bengaluru, Karnataka 560001`
- Phone: `9876543210`
- Timezone: `Asia/Kolkata`
- Currency: `INR`
- Receipt header: `Cheekoo Coffee House`
- Receipt footer: `Thank you for visiting.`
- UPI ID: `cheekoo@upi`
- Tax label: `GSTIN`
- Tax number: `29ABCDE1234F1Z5`

All values are synthetic and safe for demos.

## Demo Users

| Role | Email | Display Name | Notes |
| --- | --- | --- | --- |
| owner | `owner@cheekoo.demo` | `Ananya Rao` | Full cafe setup and staff access. |
| admin | `manager@cheekoo.demo` | `Rohan Mehta` | Daily management and reports. |
| staff | `staff@cheekoo.demo` | `Priya Nair` | Counter/table operations. |

Passwords should not be documented with real values. Seed scripts can require environment
variables or generate one-time local demo passwords.

## Demo Tables

Use human-friendly, QR-friendly table IDs:

| ID | Label |
| --- | --- |
| `1` | Table 1 |
| `2` | Table 2 |
| `3` | Table 3 |
| `4` | Table 4 |
| `patio-1` | Patio 1 |
| `patio-2` | Patio 2 |
| `counter` | Counter |

Current Vercel QR URL format:

```text
https://cafe-pos-app-chi.vercel.app/c/cheekoo-coffee-house/table/1
```

Future branded QR URL format:

```text
https://cheekoo-coffee-house.cafepos.in/table/1
```

## Demo Menu

### Coffee

- Espresso
- Americano
- Cappuccino
- Cafe Latte
- Mocha
- Cold Coffee

### Tea

- Masala Chai
- Ginger Tea
- Lemon Iced Tea

### Breakfast

- Butter Croissant
- Veg Sandwich
- Paneer Sandwich
- Masala Omelette

### Snacks

- French Fries
- Garlic Bread
- Cheese Toast
- Chilli Paneer

### Desserts

- Chocolate Brownie
- Blueberry Cheesecake
- Tiramisu Cup

## Demo Operational Data

Create enough data to make demos feel real:

- 2 active table sessions.
- 1 active out check.
- 5 to 8 active or recent orders across statuses.
- 2 service requests, one open and one resolved.
- 2 closed sessions from earlier in the day.
- 2 tab customers, one with outstanding balance and one recently paid.
- 3 purchase vendors.
- 5 purchase items.
- 3 purchases across paid, partial, and unpaid states.
- dashboard data spanning at least 7 days.

## Demo Reports

Seed data should support:

- daily sales summary
- item ranking
- order status mix
- purchases by date
- tab outstanding balance
- receipt/KOT print previews

## Demo Data Rules

- Demo data must belong to one cafe tenant.
- Demo data should never use real customer phone numbers.
- Demo users should not share production credentials.
- Demo seeds should be idempotent.
- Demo data should be safe to reset.

## Phase 01 and Phase 05 Usage

Phase 01:

- Create an explicitly provisioned demo cafe and tenant-owned seed shape.
- Make table IDs and menu IDs cafe-local.

Phase 05:

- Reuse this data plan for provisioning starter cafes and demo cafes.
- Allow support to create this demo data without manual SQL.
