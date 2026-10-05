# Global table QR execution plan

Status: implemented and verified locally. Updated 2026-10-05.

This supersedes the cafe-local alias design for newly issued QR codes in `p1-execution-plan.md`. Existing scoped links remain supported.

## Intended behavior

Every table has one stable, globally unique opaque identifier. A printed QR contains:

```text
https://<public-app-domain>/q/<token>
```

Scanning it resolves the owning cafe and canonical table ID without requiring the user to supply a cafe slug. The entry page redirects to the existing tenant-scoped ordering page. Admins copy/download this global link. Renaming a table or changing its cafe slug preserves the token.

Use a randomly generated UUID v4 as the hash-like public token, backed by a global database unique constraint. Do not derive it from a table label, sequential ID, cafe slug, or a hash of those predictable values. This is an opaque locator; possession does not grant access to an active guest session or bypass its PIN.

## 1. Additive storage migration

- Create the next forward migration (currently `0043`); leave applied `0042` unchanged.
- Add `tables.qr_token uuid` with database default `gen_random_uuid()`, backfill every existing table, then enforce `NOT NULL` and global `UNIQUE(qr_token)`.
- Give inactive tables tokens too; availability remains a separate decision.
- Keep `qr_code`, its cafe-local uniqueness/namespace trigger, and the existing scoped resolver for old printed links. Duplicate aliases across cafes are valid and must not be promoted into globally resolvable codes.
- Ordinary creates, seeds, provisioning, and config sync use the database default. Existing-table upserts preserve the token. Label/status updates never rotate it.
- No token reassignment or rotation UI in this slice. Do not hard-delete tables with historical data or reuse a token for another table.

Acceptance: existing rows have unique tokens; concurrent inserts cannot duplicate a token; config sync and normal edits preserve tokens and legacy aliases.

## 2. Global resolver and frontend entry route

- Add a shared response contract and service endpoint `GET /q/:token/resolve`.
- Validate UUID input before querying. Resolve by globally unique token, join to its cafe, and apply the existing guest cafe read policy. Return only cafe slug, canonical table ID, and table active state.
- Return not-found for malformed/unknown tokens and unavailable cafes under the current policy. Avoid exposing any guest identity, session, orders, or admin settings.
- Add thin app route `/q/[token]`: fetch through the typed backend client with `no-store`, then temporary redirect to `/c/<resolved-slug>/table/<canonical-id>` using encoded path segments. Construct a same-origin relative destination from resolved data; accept no arbitrary redirect target.
- Preserve the existing inactive-table screen by redirecting inactive tables to their normal ordering page. Do not create a session or set cookies in the resolver.
- Keep the global lookup narrowly limited to locating a table. All subsequent data access, mutations, live events, receipts, and session checks use the existing cafe context and canonical ID.
- Avoid permanent redirects/cached resolutions so cafe-slug changes are reflected on the next scan. Ensure the public resolver is covered by existing public endpoint rate limits.

Acceptance: the same token always reaches its owning table; missing/malformed tokens are handled; normal guest registration/PIN rules and canonical cookies/storage remain intact.

## 3. Contracts and admin UI

- Add `qrToken` to admin table responses and database row types. Change `qrPath` to `/q/<qrToken>` so the existing copy and PNG download actions issue global links.
- Remove the editable QR-code field from table creation/editing. Tokens are generated automatically. Table forms retain label editing; expose the token/global path as read-only in the table list.
- Keep legacy `qrCode` request/response compatibility temporarily for older clients, but new clients no longer write aliases. Legacy edits never affect the global token.
- Use the existing canonical public app origin for copied/downloaded URLs. If no canonical-origin setting exists, add and document one; do not silently print localhost or cafe-specific hostnames for production codes. Local development may use its local origin.
- Keep owner/admin authorization and current table limits intact. Downloading a QR does not create or change the token.

Acceptance: creating a table needs no QR input; copy/download actions contain `/q/<token>` and reach the correct table; editing its label/status leaves printed codes stable.

## 4. Compatibility and architecture documentation

| Link | Behavior after rollout |
| --- | --- |
| `/q/<token>` | Resolve global table locator, redirect to scoped ordering |
| `/c/<slug>/table/<table-id>` | Existing legacy behavior |
| `/c/<slug>/table/<qr-alias>` | Existing cafe-local alias behavior |
| `/table/<table-id>` | Remains retired |

Update Phase 00's tenant resolution decision to allow global QR lookup as an explicit entry-point exception: the service derives the cafe from the token, then resumes normal tenant-scoped workflows. Update Phase 04 table-management notes, README, and P1 progress notes. Do not rewrite history to suggest `0042` provided global identifiers.

Changing the cafe slug preserves new global links, but old links containing the previous slug still follow existing slug behavior; this slice does not add slug-history redirects. Changing the public app domain requires keeping the old domain redirected to the new one for printed links to survive.

## 5. Verification

- Disposable PostgreSQL: apply the full migration chain and test upgrading rows with null aliases, configured aliases, and duplicate aliases across cafes.
- Integration: global uniqueness, concurrent inserts, token lookup into the correct cafe, malformed/missing tokens, cafe-status policy, inactive tables, label/status/config-sync preservation, old links, and unchanged role enforcement.
- Browser: create/edit a table, copy/download a global QR, scan/open its URL anonymously, start a session, revisit by legacy URL, and confirm the same cookies/session/order identity. Verify an occupied table still requires its PIN. Confirm a cafe-slug change is reflected by rescanning the global link.
- Run workspace typecheck/lint, production app build, targeted integration/E2E tests, and a file-budget scan. Verify downloaded QR payloads contain the expected canonical origin and token.

## Rollout and completion

1. Apply the additive migration before service code reads `qr_token`.
2. Deploy service resolver/contracts, then the app entry route and admin changes.
3. Verify global, legacy-ID, and legacy-alias links in the target environment before issuing new printed codes.
4. Preserve the new column on application rollback. Once global codes are printed, keep the `/q` entry route operational even if other UI changes roll back; an older app lacking that route cannot serve those codes.

Estimated effort: 2–3 developer days across storage/resolution, admin changes, and verification. Complete when global QR links work without a supplied cafe slug, remain stable on edits, preserve old printed URLs, and all required tests pass. No production database changes or implementation are included in this planning step.

## Implementation record — 2026-10-05

Migration `0043_global_table_qr_tokens.sql` adds UUID defaults, backfill, NOT NULL, and global uniqueness. Admin responses issue `/q/<qrToken>`. The global service resolver and app redirect use no-store reads and preserve canonical session identity. New tables no longer auto-create cafe-local aliases; older clients and existing aliases remain supported. The admin QR input is removed. Copy/download optionally use `NEXT_PUBLIC_APP_ORIGIN`, otherwise the current browser origin.

Validation: workspace typecheck/lint pass; 11 targeted integration tests pass, with an additional run confirming cafe-slug and config-upsert stability. Chromium passes global QR download, anonymous redirect, session creation, and legacy-link continuity. Tests used disposable PostgreSQL 16; no configured development/production database was changed. Existing applied migrations were left untouched. Changed feature components/routes remain within their file budgets; pre-existing large contract/client files remain shared compatibility surfaces.

To activate in an existing database, run `npm run db:migrate -w service`, then deploy/restart the updated service and app. Keep the public app domain stable for printed codes.

## Follow-up scope

The user requested multiple hashes mapped to one table. The [multiple QR mapping plan](multiple-table-qr-mapping-plan.md) supersedes the one-token limitation, preserves existing primary links, and excludes batch printing or QR inventory workflows. This follow-up is planned, not implemented.

Many-to-one mapping follow-up implemented in migration 0044. See the multiple QR mapping plan for usage and verification.
