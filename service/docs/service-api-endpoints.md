# CafePOS Service API Endpoint Inventory

Generated from the Fastify service in `service/src` on 2026-08-20.

Companion OpenAPI 3.1 spec: `docs/service-api-openapi.json`.

## Trace Scope

This inventory traces route registration in `service/src/app.ts`, route handlers under
`service/src/domains/**/routes.ts`, shared auth pre-handlers in
`service/src/infra/http/admin-auth.ts`, validation schemas in
`packages/backend-contract/src/schemas.ts` and local domain schemas, and repository functions used
by handlers.

## Shared Behavior

- Standard service errors usually use `{ error: { code, message, requestId } }`.
- Some mutation repositories return domain-specific `error.code` values such as
  `table_not_found`, `order_not_found`, or `tab_phone_duplicate`; those exceed the enum in
  `packages/backend-contract`.
- Media upload errors use `{ ok: false, code, message }` without `requestId`.
- Unhandled Fastify errors use the global handler. It maps 400, 401, 403, 404, 409, 503, and 500
  to shared error envelopes, with 500 messages hidden as `Internal server error`.
- Authenticated admin routes require `Authorization: Bearer <accessToken>`.
- Cafe-scoped admin routes also require an active cafe. The service uses
  `x-cafepos-cafe-id` when provided, otherwise `auth.activeCafe` if exactly one active cafe is
  available. Missing active cafe returns 400; an unauthorized selected cafe returns 403.
- Owner-only routes require cafe role `owner`. Owner/admin routes require `owner` or `admin`.
  General cafe-context routes allow `owner`, `admin`, or `staff`.
- Mutating cafe routes also pass license/status gates and a tenant HTTP rate limit of 120 requests
  per minute per cafe/user bucket. Rate-limit failures return 429.
- Public guest ordering routes resolve tenant by path `:cafeSlug`, then filter data by
  `cafe_id` plus table/session identifiers.
- Public menu routes resolve tenant by `?cafeSlug=` query, then filter by `cafe_id`.
- Support-console routes are separate from cafe membership and require
  `x-cafepos-support-key`.

## Health

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /health` | None | None | `{ ok: true, service, uptimeSeconds, timestamp }` | 200; unhandled 500 unlikely | No tenant context |
| `GET /ready` | None | None | `{ ok: true, database: "reachable", service, timestamp }` | 200; 503 with `{ ok: false, database: "unreachable", service, timestamp }` | No tenant context |

## Admin Auth and Context

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /auth/admin/me` | Admin bearer | Optional `x-cafepos-cafe-id` only affects resolved `request.cafe`, not response shape | `{ ok: true, auth }` | 200; 401 missing/invalid token | No cafe required |
| `PATCH /auth/admin/profile` | Admin bearer | Body `{ displayName, email, avatarUrl, currentPassword, newPassword }`; `currentPassword` required only when changing password | `{ ok: true, auth }` | 200; 400 invalid payload or invalid current password; 401; 409 email taken | User-scoped; clears auth cache for user |
| `POST /auth/admin/login` | None; Fastify rate limit 10/min | Body `{ email, password }` | `{ ok: true, auth, session: { accessToken, refreshToken } }` | 200; 400 invalid payload; 401 invalid credentials | Returns active cafe memberships; `activeCafe` only if exactly one active membership |
| `POST /auth/admin/verify-session` | None | Body `{ accessToken, refreshToken }` | `{ ok: true, auth }` | 200; 400 invalid payload; 401 invalid/expired session | Returns active cafe memberships |
| `POST /auth/admin/refresh` | None | Body `{ refreshToken }` | `{ ok: true, auth, session: { accessToken, refreshToken } }` | 200; 400 invalid payload; 401 invalid/expired refresh token | Refreshes the current session only |
| `POST /auth/admin/logout` | None | Body `{ accessToken?, refreshToken? }` | `{ ok: true }` | 200; 400 invalid payload | Revokes matching current session token hashes only |
| `GET /auth/admin/cafe-context` | Admin bearer plus active cafe | Optional `x-cafepos-cafe-id` | `{ ok: true, auth, cafe }` | 200; 400 no active cafe; 401; 403 no membership | Validates selected cafe membership |
| `GET /auth/admin/cafe-context/owner` | Admin bearer plus owner role | Optional `x-cafepos-cafe-id` | `{ ok: true }` | 200; 400; 401; 403 non-owner | Validates selected cafe membership and role |
| `GET /auth/admin/cafe-context/owner-admin` | Admin bearer plus owner/admin role | Optional `x-cafepos-cafe-id` | `{ ok: true }` | 200; 400; 401; 403 staff or no membership | Validates selected cafe membership and role |

## Public Menu

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /menu/categories` | None | Query `cafeSlug` required | Array of `{ id, name, sort_order }` active categories | 200; 400 missing slug; 404 cafe not found | Resolves `cafeSlug` to `cafes.id`; filters `menu_categories.cafe_id` |
| `GET /menu/items` | None | Query `cafeSlug` required | Array of available menu item rows with snake_case fields | 200; 400 missing slug; 404 cafe not found | Resolves `cafeSlug`; filters `menu_items.cafe_id` |
| `GET /menu/tables` | None | Query `cafeSlug` required | Array of active `{ id, label, is_active }` tables | 200; 400 missing slug; 404 cafe not found | Resolves `cafeSlug`; filters `tables.cafe_id` |

## Guest Table Ordering

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /c/{cafeSlug}/tables/{tableId}/ordering-page` | None | Path `cafeSlug`, `tableId`; query `currentSessionId?`, `isAdminPreview?` string `"true"` | `TableOrderingPageData`: table, activeSession, categories, items, receiptSettings, orders, errors, accessibleSessionId, hasError | 200; 400 missing slug/table id; 404 cafe not found | Filters table/menu/session/orders/settings by resolved `cafe_id` and `tableId` |
| `POST /c/{cafeSlug}/tables/{tableId}/sessions` | None | Body `{ currentSessionId?, orderIdentity: { name, phone }, providedPin? }` | `{ ok: true, sessionId, outcome }` or `{ ok: false, message }` | 200; 400 invalid payload; 403 cafe mutation/session limit; 404 cafe not found; 429 tenant rate limit | Resolves `cafeSlug`; table/session lookup uses `cafe_id` and `tableId` |
| `POST /c/{cafeSlug}/tables/{tableId}/sessions/restore` | None | Body `{ sessionId }` | `{ ok: true, session: { id, guest_name, guest_phone } }` | 200; 400 invalid payload; 404 cafe or active session not found | Requires matching `cafe_id`, `tableId`, active `sessionId` |
| `POST /c/{cafeSlug}/tables/{tableId}/service-requests` | None | Body `{ currentSessionId?, requestType: "payment"|"assistance", note }` | `{ ok: true }` or `{ ok: false, message }` | 200; 400 invalid payload; 403 cafe mutation gate; 404 cafe not found; 429 tenant rate limit | Inserts only through active session matching `cafe_id` and `tableId` |
| `POST /c/{cafeSlug}/orders/table` | None | Body `{ currentSessionId?, storedIdentity?, requestedItems, note, tableId }` | `{ ok: true, orderId, orderIdentity }` or `{ ok: false, message }` | 200; 400 invalid payload; 403 cafe mutation gate; 404 cafe not found; 429 tenant rate limit | Resolves `cafeSlug`; validates active session and menu items by `cafe_id`; table id is in body |

## Live Tickets and WebSockets

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `POST /live/admin-ticket` | Admin bearer plus active cafe | Optional `x-cafepos-cafe-id` | `{ ok: true, ticket, expiresAt }`; ticket TTL 30 seconds and one use | 200; 400; 401; 403; 429 live ticket limit | Ticket includes selected `cafeId` |
| `POST /live/tables/{tableId}/ticket` | Admin bearer with active cafe, or guest active `sessionId` | Path `tableId`; body `{ sessionId? }`; optional admin bearer and cafe header | `{ ok: true, ticket, expiresAt }` | 200; 400 missing table id; 401 table session access required; 429 ticket limit | Admin path validates active table in selected cafe; guest path infers cafe from active session and table |
| `GET /live/admin?ticket=...` | One-use live ticket | Query `ticket` | WebSocket upgrade; server sends `LiveEvent` JSON | 101; WebSocket close 1008 invalid ticket; close 1013 connection limit | Ticket must be kind `admin`; client joins cafe admin room |
| `GET /live/tables/{tableId}?ticket=...` | One-use live ticket | Path `tableId`; query `ticket` | WebSocket upgrade; server sends table `LiveEvent` JSON | 101; WebSocket close 1008 invalid/mismatched ticket; close 1013 connection limit | Ticket must be kind `table` and match table id; client joins cafe/table room |

## Admin Live Operations

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/overview` | Active cafe, any role | Optional cafe header | `{ generatedAt, sessions, outChecks, orders, serviceRequests }` | 200; 400; 401; 403 | All reads filter by `request.cafe.cafeId`; cache keyed by cafe id |
| `POST /admin/orders` | Active cafe plus mutation gate, any role | Body is unvalidated in code; inferred `{ orderType, tableId?, outCheckId?, customerName?, customerPhone?, note?, items?, customItems? }` | `{ ok: true, outCheckId, createdSession, createdOutCheck, revalidateTableId }` | 200; 400 table inactive, out check closed, missing items, unavailable item; 401; 403; 404 table/out check; 429 | Table/out-check/menu writes filter by `cafe_id`; broadcasts scoped by cafe |
| `PATCH /admin/tables/{tableId}/orders/{orderId}` | Active cafe plus mutation gate | Body `{ status }`, one of `placed`, `preparing`, `served`, `cancelled` | `{ ok: true, tableId }` | 200; 400 invalid status; 401; 403; 404 order not found for table; 429 | Updates order only where `cafe_id`, `orderId`, and `tableId` match |
| `PATCH /admin/orders/{orderId}/status` | Active cafe plus mutation gate | Body `{ status }` | `{ ok: true, tableId }` | 200; 400 invalid status; 401; 403; 404 order not found; 429 | Updates order only where `cafe_id` and `orderId` match |
| `PATCH /admin/orders/{orderId}/items/{itemId}` | Active cafe plus mutation gate | Body `{ action: "decrement"|"remove" }` | `{ ok: true, tableId, message }` | 200; 400 invalid action; 401; 403; 404 order or item not found; 429 | Mutates item/order totals only where `cafe_id` matches |
| `DELETE /admin/tables/{tableId}/session` | Active cafe plus mutation gate | Body `{ sessionId }` | `{ ok: true }` | 200; 400 missing session id or inactive session; 401; 403; 404 session not found; 429 | Closes session, archives orders, resolves requests by `cafe_id`, `tableId`, `sessionId` |

## Cafe Settings and Account

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/cafe-settings` | Owner/admin | Optional cafe header | `{ ok: true, settings }` | 200; 400; 401; 403 | Reads selected cafe settings by `cafe_id` |
| `GET /admin/cafe-account` | Owner only | Optional cafe header | `{ ok: true, account }` | 200; 400; 401; 403 | Reads selected cafe subscription, features, usage, onboarding |
| `PATCH /admin/cafe-settings` | Owner/admin | Body `UpdateCafeSettingsRequest` | `{ ok: true, settings }` | 200; 400 invalid payload; 401; 403 | Owners can update all settings; admins cannot change receipt/tax/UPI fields because route preserves current values |

## Menu and Table Management

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/menu/categories` | Owner/admin | Optional cafe header | `{ ok: true, categories }` | 200; 400; 401; 403 | Filters by selected `cafe_id` |
| `POST /admin/menu/categories` | Owner/admin plus mutation gate | Body `{ name, sortOrder }` | `{ ok: true, category }` | 200; 400 invalid payload; 401; 403 plan/status/limit; 429 | Creates category with tenant-local id under `cafe_id` |
| `PATCH /admin/menu/categories/order` | Owner/admin plus mutation gate | Body `{ categoryIds }` | `{ ok: true }` | 200; 400 invalid payload; 401; 403; 404 unknown category; 429 | Reorders only categories found under selected `cafe_id` |
| `PATCH /admin/menu/categories/{categoryId}` | Owner/admin plus mutation gate | Body `{ name, sortOrder }` | `{ ok: true, category }` | 200; 400 invalid payload; 401; 403; 404; 429 | Updates only selected cafe category |
| `PATCH /admin/menu/categories/{categoryId}/status` | Owner/admin plus mutation gate | Body `{ isActive }` | `{ ok: true, category }` | 200; 400 invalid payload; 401; 403 activation limit; 404; 429 | Updates only selected cafe category |
| `GET /admin/menu/items` | Owner/admin | Optional cafe header | `{ ok: true, items }` | 200; 400; 401; 403 | Filters by selected `cafe_id` |
| `POST /admin/menu/items` | Owner/admin plus mutation gate | Body `MenuItemRequest` | `{ ok: true, item }` | 200; 400 invalid payload; 401; 403 availability limit; 404 category missing; 429 | Validates category and item under selected `cafe_id` |
| `PATCH /admin/menu/items/order` | Owner/admin plus mutation gate | Body `{ itemIds, newCategory? }` | `{ ok: true }` | 200; 400 invalid payload; 401; 403; 404 item/category missing; 429 | Reorders/moves only selected cafe items/categories |
| `PATCH /admin/menu/items/{itemId}` | Owner/admin plus mutation gate | Body `MenuItemRequest` | `{ ok: true, item }` | 200; 400 invalid payload; 401; 403 activation limit; 404 item/category missing; 429 | Updates only selected cafe item/category |
| `PATCH /admin/menu/items/{itemId}/availability` | Owner/admin plus mutation gate | Body `{ isAvailable }` | `{ ok: true, item }` | 200; 400 invalid payload; 401; 403 activation limit; 404 item missing; 429 | Updates only selected cafe item |
| `GET /admin/tables` | Owner/admin | Optional cafe header | `{ ok: true, tables }` | 200; 400; 401; 403 | Filters by selected `cafe_id`; QR path embeds cafe slug |
| `POST /admin/tables` | Owner/admin plus mutation gate | Body `{ label }` | `{ ok: true, table }` | 200; 400 invalid payload; 401; 403 table limit; 409 duplicate; 429 | Creates tenant-local table id under `cafe_id` |
| `PATCH /admin/tables/{tableId}` | Owner/admin plus mutation gate | Body `{ label }` | `{ ok: true, table }` | 200; 400 invalid payload; 401; 403; 404; 429 | Updates table only under selected `cafe_id` |
| `PATCH /admin/tables/{tableId}/status` | Owner/admin plus mutation gate | Body `{ isActive }` | `{ ok: true, table }` | 200; 400 invalid payload; 401; 403 activation limit; 404; 429 | Updates table only under selected `cafe_id` |

## Staff Management

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/staff` | Owner/admin | Optional cafe header | `{ ok: true, staff }` | 200; 400; 401; 403 | Lists memberships for selected `cafe_id` |
| `POST /admin/staff` | Owner plus staff-invite mutation gate | Body `{ email, role }` | `{ ok: true, staffMember }` | 200; 400 invalid payload; 401; 403 past due/status/limit; 404 admin user must already exist; 429 | Upserts membership under selected `cafe_id` |
| `POST /admin/staff/users` | Owner plus staff-invite mutation gate | Body `{ email, role, displayName, password }` | `{ ok: true, staffMember }` | 200; 400 invalid payload; 401; 403 past due/status/limit; 409 user exists; 429 | Creates global admin user then membership under selected `cafe_id` |
| `PATCH /admin/staff/{membershipId}/role` | Owner plus mutation gate | Body `{ role }` | `{ ok: true, staffMember }` | 200; 400 invalid payload; 401; 403; 404 membership missing; 409 would remove final active owner; 429 | Updates membership only where selected `cafe_id` matches |
| `PATCH /admin/staff/{membershipId}/status` | Owner plus mutation gate | Body `{ status: "active"|"deactivated" }` | `{ ok: true, staffMember }` | 200; 400 invalid payload; 401; 403; 404 membership missing; 409 would deactivate final active owner; 429 | Updates membership only where selected `cafe_id` matches |

## Tabs and Out Checks

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/tabs` | Active cafe, any role | Optional cafe header | `{ generatedAt, tabs }` | 200; 400; 401; 403 | Active tabs, charges, payments filtered by `cafe_id` |
| `POST /admin/tabs` | Active cafe plus mutation gate | Body `{ name, phone }` | `{ ok: true, tab }` | 200; 400 invalid payload; 401; 403; 409 duplicate phone; 429 | Creates tab under selected `cafe_id`; phone uniqueness is cafe-local |
| `GET /admin/tabs/{tabId}` | Active cafe, any role | Path `tabId` | `{ generatedAt, tab, charges, payments }` | 200; 400; 401; 403; 404 tab missing | Reads only selected cafe tab |
| `POST /admin/tabs/{tabId}/payments` | Active cafe plus mutation gate | Body `{ amountCents }` | `{ ok: true, payment }` | 200; 400 invalid payload, inactive tab, overpayment; 401; 403; 404 tab missing; 429 | Locks and writes payment under selected `cafe_id` |
| `POST /admin/tables/{tableId}/session/{sessionId}/transfer-to-tab` | Active cafe plus mutation gate | Body `{ tabAccountId }` | `{ ok: true }` | 200; 400 invalid payload, session closed, empty transfer; 401; 403; 404 tab/session missing; 429 | Requires tab and active table session in same `cafe_id`; duplicate transfer is idempotent `ok: true` |
| `GET /admin/out-checks/{outCheckId}/receipt` | Active cafe plus mutation gate | Path `outCheckId` | `{ ok: true, guestName, orders }` | 200; 401; 403; 404 out check missing; 500 no orders loaded; 429 | Loads out-check and orders by selected `cafe_id` |
| `POST /admin/out-checks/{outCheckId}/close` | Active cafe plus mutation gate | Path `outCheckId` | `{ ok: true }` | 200; 400 already closed; 401; 403; 404 missing; 429 | Closes out check and archives orders by selected `cafe_id` |
| `POST /admin/out-checks/{outCheckId}/transfer-to-tab` | Active cafe plus mutation gate | Body `{ tabAccountId }` | `{ ok: true }` | 200; 400 out check closed or empty transfer; 401; 403; 404 tab/out check missing; 429 | Requires tab and out check in same `cafe_id`; duplicate transfer is idempotent `ok: true` |

## Purchases

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/vendors` | Active cafe, any role | Optional cafe header | Array of vendor rows | 200; 400; 401; 403 | Filters by selected `cafe_id` |
| `POST /admin/vendors` | Active cafe plus mutation gate | Body `{ name, phone, address, notes }` | `{ ok: true, vendor }` | 200; 400 invalid payload; 401; 403; 429 | Creates vendor under selected `cafe_id` |
| `PATCH /admin/vendors/{vendorId}` | Active cafe plus mutation gate | Body `{ isActive }` | `{ ok: true, vendor }` | 200; 400 invalid payload; 401; 403; 404 vendor missing; 429 | Updates vendor only under selected `cafe_id` |
| `GET /admin/purchase-items` | Active cafe, any role | Optional cafe header | Array of purchase item rows | 200; 400; 401; 403 | Filters by selected `cafe_id` |
| `POST /admin/purchase-items` | Active cafe plus mutation gate | Body `{ name }` | `{ ok: true, purchaseItem }` | 200; 400 invalid payload; 401; 403; 429 | Creates item under selected `cafe_id` |
| `PATCH /admin/purchase-items/{itemId}` | Active cafe plus mutation gate | Body `{ isActive }` | `{ ok: true, purchaseItem }` | 200; 400 invalid payload; 401; 403; 404 item missing; 429 | Updates item only under selected `cafe_id` |
| `GET /admin/purchases` | Active cafe, any role | Query `limit?` integer-like string; invalid ignored | Array of purchases with lines | 200; 400; 401; 403 | Filters by selected `cafe_id` |
| `GET /admin/purchases-data` | Active cafe, any role | Query `page?`, `pageSize?`; invalid values default; pageSize max 100 | `{ generatedAt, vendors, purchaseItems, purchases, pagination }` | 200; 400; 401; 403 | All datasets filter by selected `cafe_id` |
| `POST /admin/purchases` | Active cafe plus mutation gate | Body `{ payload: { purchase, lines } }` | `{ ok: true, purchaseId }` | 200; 400 invalid payload/totals/inactive vendor/item; 401; 403; 404 vendor missing; 429 | Validates vendor/items and inserts purchase/lines under selected `cafe_id` |
| `PATCH /admin/purchases/{purchaseId}` | Active cafe plus mutation gate | Body `{ payload: { purchase, lines } }` | `{ ok: true, purchaseId }` | 200; 400 invalid payload/totals/inactive vendor/item; 401; 403; 404 purchase/vendor missing; 429 | Locks purchase under selected `cafe_id` and replaces lines |
| `DELETE /admin/purchases/{purchaseId}` | Active cafe plus mutation gate | Path `purchaseId` | `{ ok: true, purchaseId }` | 200; 401; 403; 404 purchase missing; 429 | Deletes purchase only under selected `cafe_id` |

## Reporting and Exports

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/dashboard` | Active cafe, any role | Query `from?`, `to?` Unix seconds or ms, `timezone?`; invalid range falls back to today | Dashboard object with range, kpis, sales mix, top items, trends, orders, ops snapshot | 200; 400; 401; 403 | All reads filter by selected `cafe_id` |
| `GET /admin/reports/daily-sales` | Active cafe, any role | Query `date?` `YYYY-MM-DD`, `timezone?`; invalid date/timezone falls back | `{ ok: true, cafeId, range, totals }` | 200; 400; 401; 403 | Aggregates orders by selected `cafe_id` |
| `GET /admin/reports/item-sales` | Active cafe, any role | Query `date?`, `timezone?`; invalid falls back | `{ ok: true, cafeId, range, items }` | 200; 400; 401; 403 | Aggregates orders/items by selected `cafe_id` |
| `GET /admin/exports/orders.csv` | Active cafe plus `csvExports` feature | Query `from?`, `to?`, `timezone?` | `text/csv` with metadata rows and order rows | 200; 400; 401; 403 feature/status/role; 429 not used here; 500 | Exports only selected cafe orders |
| `GET /admin/exports/purchases.csv` | Active cafe plus `csvExports` feature | Query `from?`, `to?`, `timezone?` | `text/csv` with metadata rows and purchase rows | 200; 400; 401; 403; 500 | Exports only selected cafe purchases |
| `GET /admin/exports/tabs.csv` | Active cafe plus `csvExports` feature | Query `from?`, `to?`, `timezone?` | `text/csv` with metadata rows and tab rows | 200; 400; 401; 403; 500 | Exports only selected cafe tabs updated in range |
| `GET /admin/schema-readiness` | Admin bearer | None | `{ ok, checks: [{ id, label, ok, detail }] }` | 200; 401; check failures are embedded, not HTTP failures | Not tenant-scoped; diagnostic schema checks are global |

## Audit Logs

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /admin/audit-logs` | Owner only | Query `cursor?` base64url JSON cursor, `limit?`; invalid limit defaults; limit clamped 1..200 | `{ events, nextCursor }` | 200; 400; 401; 403 | Lists audit logs for selected `cafe_id` only |

## Media

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `POST /admin/media/images` | Admin bearer; cafe uploads also require owner/admin active cafe | Multipart image plus fields `purpose`, `cafeId?`, `menuItemId?`, `userId?`; supported purposes `admin-profile-photo`, `cafe-logo`, `menu-item-image`; JPG/PNG/WebP up to 5 MB | `{ ok: true, image: { path, url } }` | 200; 400 no image, invalid purpose, missing active cafe, too large, invalid type; 401; 403 staff cafe upload; 500 storage not configured; 502 upload failed | Profile photo uses authenticated user id; cafe/menu uploads override submitted cafe id with selected `request.cafe.cafeId` |

## Support Console

| Endpoint | Auth | Parameters and Body | Success | Status Codes and Errors | Tenant Isolation |
| --- | --- | --- | --- | --- | --- |
| `GET /support/cafes` | `x-cafepos-support-key` | Query `search?`, `status?` in `trialing`, `active`, `past_due`, `disabled` | `{ cafes }` | 200; 400 invalid status; 401 bad key; 404 support disabled | Global support view across cafes |
| `GET /support/cafes/{cafeId}` | Support key | Path `cafeId` | `{ cafe, customerSuccess, entitlements, onboarding, users }` | 200; 401; 404 support disabled or cafe missing | Global support lookup by cafe id |
| `PATCH /support/cafes/{cafeId}/subscription` | Support key | Body `{ status, planCode?, trialEndsAt?, notes? }` | Support cafe detail | 200; 400 invalid payload; 401; 404 support disabled or cafe missing | Writes cafe subscription and cafe status by path cafe id |
| `POST /support/trials/expire-due` | Support key | None | `{ ok: true, expired: [{ cafeId, cafeSlug, planCode, trialEndsAt }] }` | 200; 401; 404 support disabled | Global job moves due trial subscriptions to `past_due` |
| `PATCH /support/cafes/{cafeId}/entitlements` | Support key | Body `{ features?, limits?, notes? }` | Support cafe detail, after updating entitlements | 200; 400 invalid payload; 401; 404 support disabled or cafe missing | Writes entitlement overrides for path cafe id |
| `PATCH /support/cafes/{cafeId}/customer-success` | Support key | Body customer success patch fields | Support cafe detail | 200; 400 invalid payload; 401; 404 support disabled or cafe missing | Writes support metadata for path cafe id |

## Things Not Confidently Inferred

- The service does not register Fastify JSON schemas, so most response schemas are inferred from
  TypeScript types, Zod schemas, SQL select lists, and mapper functions.
- `POST /admin/orders` does not use a Zod schema. Its body and success response are inferred from
  `createAdminOrder` and may accept extra or malformed fields until repository/database logic fails.
- Several repository mutation error codes are not part of the shared contract enum. The OpenAPI
  spec therefore treats `error.code` as a string instead of the stricter shared enum.
- WebSocket client-to-server message payloads are not handled by application code. Only server
  pushed `LiveEvent` payloads and protocol ping/pong behavior are inferred.
- Public menu endpoints use `?cafeSlug=` rather than the roadmap-preferred path-based tenant URL.
  Guest ordering endpoints use `/c/{cafeSlug}/...`.
- `POST /live/tables/{tableId}/ticket` lets guest access prove tenant context via `sessionId`
  rather than a cafe slug. The cafe is inferred from the active session row.
- Dashboard/report/export query parameters are normalized with fallbacks rather than rejected.
  The fallback behavior is inferred from date helper functions.
- Media multipart field name for the uploaded file is not enforced by code because `request.file()`
  accepts the first file part.
