# P1 execution plan

Status: in progress; reports chart replacement implemented. QR aliases implemented; public menu has not started. Reviewed against `/home/akhil/Downloads/PLAN.md` and the current repository on 2026-10-05.

## Scope and delivery order

| Slice | Deliverable | Dependency | Estimate |
| --- | --- | --- | --- |
| 1 | Recharts sales/order trends | Existing dashboard response | 1–2 days |
| 2a | QR alias storage, contracts, and resolution | Forward database migration | Part of 3–4 days for QR |
| 2b | QR management and guest session compatibility | Slice 2a | Part of 3–4 days for QR |
| 3 | Public read-only outlet menu | Existing tenant/menu data; independent of QR | 1–2 days |
| 4 | End-to-end verification and fixes | All three features | 1 day |

Allow approximately **6–9 developer days**, subject to database/browser test availability. Implement one slice at a time, with validation and review notes attached to each. The public menu can be implemented before QR if the migration work is blocked.

Table-session shifting remains P2. This batch does not add online ordering to the public menu, multiple QR aliases per table, historical QR redirects, a new tenant URL strategy, or new report calculations.

## 1. Reports chart replacement

### Current implementation

- `app/src/features/admin-dashboard/TrendCard.tsx` contains hand-drawn SVG graphs and custom horizontal bars.
- `AdminDashboardView.tsx` selects graphs for daily buckets and bars for hourly buckets. Hourly orders already appear as horizontal bars; the requested change replaces their implementation with Recharts.
- `TrendDisplayPoint` carries labels, revenue in cents, and order counts. Reporting already applies cafe timezone and business-day rules in the service.

### Implementation

1. Add a React 19-compatible Recharts release to the app workspace and lockfile. Keep chart code in a client component while preserving server-side dashboard fetching.
2. Split chart rendering into focused sales and order chart components under `features/admin-dashboard`. Retain `TrendCard` as the themed card wrapper.
3. Use a line/area chart for sales across hourly and daily buckets. Keep monetary values in cents and format axes/tooltips through the existing INR helpers.
4. Use horizontal bars for hourly orders: `BarChart layout="vertical"`, numeric X axis, categorical hour Y axis. Keep hours in the response's chronological business-day order rather than sorting by count. Use vertical bars for daily orders, preserving their current orientation.
5. Size charts responsively with an explicit height. Make all hourly rows readable through sufficient height or a bounded scrolling container. Counts use integer ticks; zero values must not appear as positive sales/orders.
6. Preserve existing headings, filters, totals/peak summaries where present, colors, and loading/error behavior. Support empty, all-zero, and single-bucket data. Keep a readable text representation of the data for accessibility and keyboard/touch access to values.
7. Remove obsolete SVG/path helpers only after checking their remaining callers. Leave service reporting queries and response contracts unchanged.

Reference: [official Recharts BarChart API](https://recharts.github.io/en-US/api/BarChart/).

### Acceptance and checks

- Sales totals and order counts match the current dashboard response for Today, daily ranges, and custom dates.
- Hourly orders show horizontal bars with legible hour labels and integer counts.
- Empty/zero/single-point datasets render without misleading bars or runtime errors.
- Desktop/mobile, light/dark theme, keyboard/touch, and date-filter changes work without hydration or responsive-container warnings.
- Extend `tests/e2e/admin-dashboard/dashboard-summary.spec.ts` and `date-filter.spec.ts` for relevant behavior. Add unit tests only for new data transformation logic, not Recharts internals.

## 2. Table QR mapping

### Current implementation and compatibility requirement

- `service/src/domains/menu/table-management-repository.ts` derives `qrPath` directly from the table ID. The admin UI displays and copies that path.
- `tableRequestSchema` currently accepts only a label; `adminTableSchema` has a path but no alias field.
- The guest page at `app/src/app/c/[cafeSlug]/table/[tableId]/page.tsx` uses its URL parameter for cookies, actions, receipt data, and session identity. `app/src/lib/table-session.ts` also keys cookies/storage by cafe slug and table ID.
- URLs must retain `/c/[cafeSlug]/table/[code]`. Keep the existing route folder name if convenient; interpret its parameter as an incoming code and resolve it before session handling.

### Storage and API slice

1. Add the next forward migration, after inspecting the latest migration number at implementation time. Add nullable `qr_code` to `public.tables` with a unique partial index on `(cafe_id, qr_code)` for non-null codes. Existing tables retain null and their current printed links; do not rewrite old migrations.
2. Default new tables to a generated alias such as `qr-<random code>`. Existing tables receive an alias when an owner/admin saves one. Renaming a table never changes its table ID or alias.
3. Normalize entered aliases by trimming and lowercasing; accept 1–64 ASCII letters/digits/hyphens, starting and ending with a letter/digit. Reject slashes, whitespace within codes, and ambiguous path characters through a shared schema. Keep legacy table IDs unchanged.
4. Extend shared admin table responses with nullable `qrCode`, and create/update requests with an optional alias value. Omitted values preserve existing behavior; explicit null clears an alias and restores the legacy path. Keep existing endpoint paths and table IDs stable.
5. A code must not equal another table's ID in the same cafe, and a newly allocated table ID must not equal another table's alias. Enforce both directions under a shared cafe-scoped transaction lock for table creation/alias updates; the alias index separately enforces duplicate aliases. Return actionable conflict errors, including concurrent assignment attempts.
6. Add a small public resolver, proposed service route `GET /c/:cafeSlug/tables/:code/resolve`, returning canonical table ID, label, and active state. Look up within the resolved cafe only. Unknown codes/cafes return not-found; inactive tables retain the existing ordering-disabled behavior. A QR code is a locator, not session authorization.
7. Compute `qrPath` using the alias when configured, otherwise the table ID. Remove reliance on the repository's fabricated `default` slug fallback: paths must use a real resolved cafe slug.
8. Preserve owner/admin and cafe-mutation authorization, table limits, tenant context, audit conventions, and relevant cache invalidation/live refresh behavior.

### Admin and guest slice

1. Add the QR code field and field-level errors to table create/edit forms. Display the active path and retain copy/open actions. Use the existing `qrcode` dependency for a QR preview/download if adding those controls to the table workflow.
2. Show a concrete warning before replacing/clearing an assigned alias: its previous alias URL stops working. Legacy table-ID URLs continue working. V1 has one configured alias per table plus legacy compatibility, not an alias-history registry.
3. Resolve the incoming URL code before reading session/identity cookies. Pass the canonical table ID into ordering-page reads, server actions, session restore, browser storage, live tickets/events, and receipt generation.
4. Keep guest navigation URLs valid whether the guest entered through an alias or a legacy link. Ensure server-action redirects and client URL construction do not accidentally use aliases as database/session IDs.
5. Verify admin preview follows the same canonical resolution. Do not weaken the existing PIN/session-ownership checks.
6. Extend config-sync/seeding and database row types where they touch table writes: ordinary label/config updates must preserve an assigned alias. Review ID-changing config behavior for alias collisions.
7. Update the guest table URL architecture decision and relevant Phase 04 notes to document aliases while retaining path-based cafe tenant resolution.

### Acceptance and checks

- Same alias in different cafes succeeds; duplicate aliases in one cafe fail.
- Alias/legacy-ID collisions fail in both directions, including concurrent writes.
- Existing printed table URLs still work after migration, label edits, and alias assignment.
- Alias links reach the correct table; session cookies and browser storage are shared with that table's legacy link. Orders/service requests/events use the canonical ID.
- Replacing an alias invalidates the previous alias while leaving the table/session and legacy URL intact.
- Missing/inactive tables, unknown cafes, unauthorized management, and attempts to access another cafe behave correctly.
- Add service integration tests alongside `menu-tenant-scope`, `guest-session-tenant-scope`, and `guest-order-tenant-scope`; add E2E coverage for alias management and alias-to-legacy session continuity. Test config sync preserving aliases.

## 3. Read-only public outlet menu

### Implementation

1. Add a dedicated public service read endpoint, proposed `GET /c/:cafeSlug/menu`, with shared request/response contracts and a typed backend client method. Resolve tenant context using the existing guest read policy. Unknown/archived cafes return not-found; retain the current read policy for other cafe states without introducing new acceptance or subscription exceptions.
2. Fetch only public branding/theme fields, active categories, and available items in those categories. Use cafe-scoped queries and existing sorting/portion-pricing conventions. Do not return guest identities, sessions, orders, payments, internal settings, or admin-only fields.
3. Extract shared menu selection/query/mapping logic where it genuinely overlaps the table menu, with parity tests. The new endpoint must not call the ordering-page loader, which currently also fetches sessions/orders/receipt settings. Ensure inactive-category items cannot leak into the public menu.
4. Add `/c/[cafeSlug]/menu` with a thin server page and a focused `features/public-menu` view. Show outlet branding, category navigation, search/diet filters, item photos/descriptions, and base/half/full prices where configured.
5. Reuse guest formatting and presentation primitives. `GuestMenuSections.tsx` currently combines item presentation with quantity controls, so extract shared display pieces rather than rendering an ordering component in disabled preview mode.
6. Do not mount cart, quantity steppers, guest registration, session auto-resume, order history, payment, or service-request flows. Browsing must not set table-session cookies or create sessions.
7. Start with uncached/no-store reads so menu edits and availability changes are reflected on reload. No live subscription or timer is required for v1. If caching is later needed, use cafe-scoped keys and explicit menu mutation invalidation.
8. Add a copy/open public-menu link in the existing menu management surface so the outlet can share it. Define useful loading, empty-menu, no-search-match, missing-cafe, and service-error states.

### Acceptance and checks

- Anonymous visitors can browse the correct outlet's menu without registering or joining a table.
- Search, category navigation, diet marks, images, and portion prices work on mobile and desktop.
- Inactive categories and unavailable items are absent; ordering matches the configured menu order.
- No ordering controls, mutation requests, session cookies, or guest-session rows are created by browsing.
- Menu edits/availability changes appear on reload. Cafe A never receives Cafe B's data, including through any future cache.
- Add service integration tests for tenant isolation, availability filtering, response field restrictions, and no session creation. Add E2E tests for anonymous browsing, absent order controls, search, and updated menu data after reload.

## Validation and rollout

After each slice, run `npm run typecheck`, `npm run lint`, and the relevant targeted tests. Build the shared contract package before app/service checks in a fresh checkout. Run the app build after chart and public-route changes to catch client/server and dependency issues.

The database-backed tests require a disposable local PostgreSQL test database. Confirm it is running and that reset/setup commands target that database before executing integration/E2E suites. The stopped test database that blocked P0 checks should be resolved before accepting QR backend work.

For release, deploy the additive QR migration before code that queries `qr_code`, then deploy service contracts/endpoints before the frontend that calls them. Validate one legacy QR, one assigned QR, and the public menu against the target environment. Application rollback leaves the additive column/index in place; no destructive down migration is needed.

P1 is complete when all three features meet their acceptance criteria, required static/build checks and targeted integration/E2E tests pass, and the actual mobile/browser journeys have recorded verification. Planning estimates do not replace these completion checks.

## Implementation progress — 2026-10-05

Slice 1 replaces custom SVG trends with Recharts 3.10.1 and a client-only chart renderer. Sales use area charts; hourly orders use horizontal bars in response order; daily orders use vertical bars. Daily total/peak summaries remain. All charts have an expandable data table, integer order axes, zero-baseline values, and explicit responsive heights; hourly order rows scroll within a bounded container. The unrelated ranking bars retain their shared helper.

Verification: workspace typecheck and lint pass; production app build passes (network access was needed for the existing Google Fonts fetch). An isolated Chromium harness rendering the actual components passes at 390, 768, and 1440 px, including empty, zero, single-point, hourly/daily datasets, accessible data tables, and no horizontal overflow. The dashboard E2E test now checks chart presence and order values in the data table; database-backed E2E execution remains pending. Harness and screenshot are under `/tmp/cafepos-p1-charts`, outside the repository.

Next slice: QR alias migration, validation/contracts, and cafe-scoped canonical table resolution before admin/guest UI changes. Follow the repository requirement to validate one narrow workflow at a time.

### QR implementation progress

Added forward migration `0042_table_qr_aliases.sql`, nullable cafe-unique aliases, format checks, and a database trigger serializing namespace writes within each cafe. The trigger also covers config sync and rejects both alias-to-ID and ID-to-alias collisions. Existing rows keep their original paths; new admin-created tables generate a stable random alias. Omitted update fields preserve aliases; explicit null clears them. Admin forms provide validation and a warning that replaced links expire, and the table list copies links/downloads QR PNGs. The public resolver returns only canonical table ID, label, and active state; the guest page resolves before reading cookies or binding actions.

Verified on disposable PostgreSQL 16: all migrations and seed scripts pass; 13 targeted integration tests pass across QR aliases, management, guest session isolation, and guest order isolation. Chromium E2E passes for admin alias assignment, PNG download, joining by alias, and the same session through a legacy URL. Workspace typecheck/lint and production app build pass. Production migration remains unapplied; deploy migration before service/frontend. No existing development or production database was reset.

Hourly order chart update: per user preference, hourly orders now use the same area-chart style and height as hourly sales, with integer count ticks. Daily orders retain vertical bars. This supersedes the original horizontal-hourly-bars requirement.

### Global QR redesign planned

The user clarified that printed QR links must identify tables globally without a cafe slug. The [global table QR execution plan](global-table-qr-execution-plan.md) supersedes cafe-local aliases for newly issued QR codes, while preserving existing scoped links. Implementation has not started.

Global QR redesign implemented: migration 0043 gives every table a globally unique opaque token; admin links use `/q/<token>` and resolve to canonical tenant-scoped ordering. Existing aliases/IDs remain compatible. See the global QR plan for validation and rollout.

### Current completion status — 2026-10-05

The subsequent QR changes supersede primary tokens: migrations 0044–0045 support multiple ordinary global hashes per table, with no primary mapping. The themed management row menu opens mapping management, including attach, download, and confirmed deletion. See the multiple-table QR mapping plan for its completed checks.

The final P1 slice is implemented: `/c/[cafeSlug]/menu` reads a dedicated public service endpoint with shared response validation and tenant-scoped menu queries. Only public branding, active categories, and available items are exposed. The page reuses guest formatting, branding, and the extracted diet indicator, with category navigation, search, diet filters, photos, and portion prices. Loading, empty, no-match, not-found, and retry states are included. Menu item management has open/copy public-link controls.

Verification: workspace typecheck and lint, isolated production app build, public-menu integration test, and Chromium mobile browser test pass. Integration checks cover tenant isolation, unavailable items, inactive categories, response fields, missing cafes, and unchanged session counts. Browser checks cover anonymous search, diet filters, availability edits after reload, absent ordering controls, zero mutation requests, and zero cookies. Tests used disposable PostgreSQL 16; no existing development or production database was reset. The public menu needs no new migration.

All P1 implementation slices are complete. Deployment and target-environment smoke checks remain rollout work.
