# Multiple QR hashes mapped to one table

Status: implemented and verified locally. Date: 2026-10-05.

This plan supersedes the one-token-per-table limitation in the global table QR plan. Scope is only the ability to attach multiple `/q/<hash>` links to a particular table.

## Behavior and boundaries

- Each hash maps to exactly one `(cafe_id, table_id)` globally.
- A table may have any number of mapped hashes; all open that same table.
- Admins can attach an existing printed hash to a table without replacing its other mappings.
- Keep the current UUID token format. “Hash” means the opaque identifier already used in `/q/<token>` links; accept a UUID or a pasted `/q/<UUID>` link, extracting only the identifier.
- Preserve current primary QR generation, copy/download actions, old global links, and scoped ID/alias links.
- No batch generation, print sheets, unassigned-token inventory, reassignment/removal controls, or new session behavior.

## 1. Add a mapping table

Create the next forward migration (currently `0044`), leaving `0042` and `0043` unchanged:

```text
table_qr_mappings
  token       uuid PRIMARY KEY
  cafe_id     uuid NOT NULL
  table_id    text NOT NULL
  created_at  timestamptz NOT NULL DEFAULT now()
  FOREIGN KEY (cafe_id, table_id) REFERENCES tables(cafe_id, id)
  INDEX (cafe_id, table_id)
```

There is deliberately no unique constraint on `(cafe_id, table_id)`: many tokens may reference one table. Use the existing table key types and normal foreign-key deletion policy; do not add cascading historical-data deletion.

Backfill every existing `tables.qr_token` into the mapping table. Retain `tables.qr_token` as the primary token for compatibility with current responses and copy/download UI.

Add a database trigger that registers the primary token on table insert and, if updated by an older/internal writer, adds the new primary mapping while preserving previous links. A token already mapped to a different table fails the write. This makes creation, seeding, provisioning, and config sync use the same globally unique namespace as manually attached hashes. Ordinary updates never rotate tokens.

## 2. Resolve all global links through mappings

Change the existing `GET /q/:token/resolve` repository query to join `table_qr_mappings` → `tables` using both cafe and table keys → `cafes`.

Preserve UUID validation, current cafe read policy, active-table behavior, response shape, no-store reads, and temporary same-origin redirects. The frontend `/q/[token]` route needs no behavior change.

All hashes resolve to the canonical table ID before cookies/session handling. A mapping grants no PIN/session authorization. Unknown hashes retain the existing not-found behavior.

## 3. Add tenant-authorized mapping management

Add shared contracts and narrow admin endpoints:

- `GET /admin/tables/:tableId/qr-mappings`: list the table's mapped tokens and `/q/<token>` paths.
- `POST /admin/tables/:tableId/qr-mappings`: attach `{ token: <UUID> }` to the table.

Resolve cafe context from authenticated membership. Require owner/admin access; mutations use the existing cafe-mutation guard. Verify the target table belongs to that cafe.

Insert using the global token primary key. Under concurrent requests:

- Same hash already assigned to the same table: idempotent success.
- Same hash assigned to a different table, including another cafe: conflict; never overwrite or reveal its owner.
- Different hashes assigned to one table: both succeed.

Log the attachment through existing audit infrastructure with the current cafe/user context. Keep SQL in a focused mapping repository, not routes. Reuse existing request/error handling and apply public/admin rate-limit conventions.

## 4. Minimal admin UI

Add a “QR mappings” action beside each table that opens a focused drawer:

- List all existing hash links for that table, marking its primary link.
- Accept a UUID or pasted QR URL in one field; validate and normalize it before calling the attach endpoint.
- Provide “Attach QR” with pending, validation, conflict, and success states.
- Refresh the list after attachment. Preserve existing primary copy/download controls.

Pasted URLs are parsed only to extract `/q/<UUID>`; do not navigate to or fetch the supplied host. Arbitrary strings and other path shapes fail validation. Mapping logic lives in a dedicated hook/client; the table screen remains an orchestrator.

No token-generation button or reassignment/removal action is added.

## 5. Verification

- Migration upgrade: existing primary tokens are backfilled and still resolve; new table inserts register mappings automatically.
- Integration: two or more hashes resolve to one table; global duplicate assignment is rejected; repeated same-table attachment succeeds; concurrent requests cannot change ownership; cross-cafe/staff attempts fail; nonexistent tables return not-found.
- Regression: label/status/config updates preserve mappings; existing primary and scoped links still work; malformed/unknown hashes behave as before.
- Browser: attach a printed UUID via table management, open both primary and additional `/q` links, and confirm identical table/session identity. Check PIN enforcement for an occupied table and mobile drawer usability.
- Unit tests only for meaningful parsing cases: UUID, pasted URL, malformed path, query/hash handling, and invalid token.
- Run workspace typecheck/lint, production app build, targeted integration/E2E tests, and file-budget review. Use disposable PostgreSQL for migration/tests.

## Rollout and completion

1. Apply the additive mapping migration.
2. Deploy service mapping resolver/endpoints and contracts.
3. Deploy the admin attachment drawer.
4. Verify a previously printed primary link and two additional hashes targeting one table.

Keep the mapping table on rollback. An old resolver reading only `tables.qr_token` cannot resolve newly attached hashes; preserve the new resolver once additional links are in use.

Update Phase 00/04 architecture notes and P1 progress to describe the many-to-one relationship when implementation lands. Estimated effort: 1–2 developer days. Complete when multiple existing hashes can be attached to one table, every link opens it with unchanged session rules, existing links remain valid, and required checks pass.

## Implementation record — 2026-10-05

Added `0044_multiple_table_qr_mappings.sql`, mapping repository/endpoints, shared contracts, and a focused QR mappings drawer with its workflow hook. Primary tokens are backfilled and registered by a trigger; all `/q` resolution now reads mappings. Attachments preserve prior mappings and reject ownership conflicts. Updated integration fixture cleanup to explicitly remove mappings before tables, keeping production foreign-key protection intact.

Verified on disposable PostgreSQL: full migration chain and seed scripts, concurrent/cross-cafe assignments, primary-token ownership conflicts, idempotence, old links, admin authorization and staff denial. Seven targeted integration tests and the parser test pass. Chromium passes attaching two additional links and retaining one session across all links and the legacy URL. Workspace typecheck/lint and an isolated production app build pass. No existing development or production database was migrated.

Activation: run `npm run db:migrate -w service`, then restart/deploy service and app. In Admin → Menu → Tables, click QR mappings beside a table, paste a UUID or `/q/<UUID>` link, and click Attach QR. Repeat for additional stickers. Hashes must use the existing UUID format.

### Primary distinction removed

Migration 0045 removes automatic primary-token generation, its registration trigger, and the table token column. Existing hashes stay in the mapping registry as ordinary links. New tables start with zero mappings. Mapping responses and UI no longer mark a primary link. Downloads operate on each attached hash. Table row actions are collapsed into the shared ManagementTable dropdown (`rowActions` and `rowActionsLabel`), containing Edit and QR mappings. The existing ManagementTable remains above its file budget; this focused addition delegates menu rendering to ManagementRowActions without broad unrelated restructuring.

Verification for primary removal: full migration chain and seven targeted integration tests pass, including new tables having no mappings. Chromium passes row-menu navigation, multiple attachments, per-hash download, and session continuity. Workspace typecheck/lint and isolated production build pass. Migration 0045 has not been applied to the configured development/production database.

Deletion follow-up: owner/admin users can delete a mapping from its themed trash action. Confirmation shows the exact link and warns that printed QR stops opening the table. Pending submission blocks duplicate actions; failures stay visible inside the confirmation, while success updates the list. Deletes are cafe/table/token scoped and audited. Other mappings and sessions are untouched. Typecheck/lint, scoped deletion/permission integration tests, and Chromium cancel/confirm/session-continuity checks pass. No new migration is required.
