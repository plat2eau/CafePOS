# Legacy Support Inventory

This inventory tracks compatibility support that should stay visible while CafePOS moves from the
single-cafe app toward a hosted SaaS product. It separates active compatibility paths from retired
schema history so old support does not quietly become permanent product surface.

## Active Compatibility Supports

| Support | Current status | Why it exists | Removal condition |
| --- | --- | --- | --- |
| Path-based tenant URLs under `/c/[cafeSlug]` | Current production-compatible tenant URL strategy. | Supports Vercel/domainless pilots before wildcard cafe subdomains are available. | Keep until subdomain routing is live; then retain only if needed as a documented fallback/redirect path. |

## Retired Legacy Supports

| Support | Current status | Notes |
| --- | --- | --- |
| Tenantless guest table page at `/table/[tableId]` | Retired from app and service routes. | Guest table access should use `/c/[cafeSlug]/table/[tableId]` until future cafe subdomains are available. |
| Previous access-token grace columns | Retired by migration `0038_remove_retired_legacy_supports.sql`. | Refresh now replaces the active access token immediately while preserving current-session-only logout semantics. |
| `pilot_starter` and `pilot_growth` plan rows | Retired by migration `0038_remove_retired_legacy_supports.sql`. | Existing subscriptions on those plan codes are remapped to canonical plans before deleting the rows. |
| `cafe_starter`, `cafe_growth`, and `cafe_pro` public plan rows | Retired by migration `0040_replace_public_subscription_plans.sql`. | Existing subscriptions are remapped to `starter`, `standard`, and `pro` before deleting the old public plan rows. |
| `admin_users.role` as authorization source | Retired by migration `0011_remove_admin_users_role.sql`. | Current authorization should read cafe-specific roles from `cafe_memberships`. |
| Default cafe request fallback | Retired from active source paths; only historical seed/backfill migrations mention the default cafe. | Tenant resolution should use explicit cafe context, not a built-in cafe. |
| `daily_order_soft_limit` plan and entitlement columns | Retired by migration `0037_drop_daily_order_soft_limits.sql`. | Monthly service sessions are now the only subscription volume metric. Old migration files still contain the historical column definitions. |

## Review Rule

Before deleting an active compatibility support, add or update tests that prove the replacement path
is tenant-safe and that old public URLs fail closed or redirect without resolving business data by a
tenant-local identifier alone.
