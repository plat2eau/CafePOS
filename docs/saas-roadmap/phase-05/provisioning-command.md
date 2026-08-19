# Phase 05: Internal Provisioning Command

This document completes Milestone 05C's first implementation slice. It records the internal command
used to provision founder-led pilots before a support-console UI exists.

## Command

```bash
npm run db:provision-cafe -w service
```

The command uses the service database connection and the starter menu/table config in
`service/config/menu.json` and `service/config/tables.json`.

## Required Environment

| Variable | Purpose |
| --- | --- |
| `PROVISION_CAFE_NAME` | Display name for the cafe. |
| `PROVISION_CAFE_SLUG` | Public tenant slug, for example `cheekoo-coffee-house`. |
| `PROVISION_OWNER_EMAIL` | Owner account email. Existing users are attached. |
| `PROVISION_OWNER_PASSWORD` | Required only when creating a new owner account. |

## Optional Environment

| Variable | Default |
| --- | --- |
| `PROVISION_CAFE_ID` | generated database UUID |
| `PROVISION_CAFE_STATUS` | `trialing` |
| `PROVISION_PLAN_CODE` | `trial_starter` |
| `PROVISION_OWNER_DISPLAY_NAME` | none |
| `PROVISION_ADDRESS` | none |
| `PROVISION_PHONE` | none |
| `PROVISION_RECEIPT_HEADER` | cafe name |
| `PROVISION_RECEIPT_FOOTER` | none |
| `PROVISION_TIMEZONE` | `Asia/Kolkata` |
| `PROVISION_TRIAL_DAYS` | `14` |
| `PROVISION_TRIAL_ENDS_AT` | computed from `PROVISION_TRIAL_DAYS` when status is `trialing` |
| `PROVISION_UPI_ID` | none |
| `PROVISION_NOTES` | `Manual Phase 05 provisioning.` |

## Behavior

In one database transaction, the command:

- creates or updates the cafe by `PROVISION_CAFE_ID` when provided, otherwise by slug
- creates the owner account when needed, or attaches an existing owner account
- creates an active owner membership
- creates or updates cafe settings
- creates or updates the manual subscription and trial window
- ensures an entitlement row exists
- seeds starter menu categories, menu items, and tables

Support-console permissions remain separate from cafe memberships. This command grants only the
explicit owner membership to the target cafe.

## Trial Expiration

```bash
npm run db:expire-trials -w service
```

This command moves due `trialing` subscriptions with `trial_ends_at <= now()` into `past_due` so
support can follow up or convert the cafe to a paid plan without manual SQL.
