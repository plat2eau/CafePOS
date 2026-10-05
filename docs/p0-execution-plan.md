# P0 execution plan

Source: `/home/akhil/Downloads/PLAN.md`, reviewed against the current repository on 2026-10-05.

This document plans the six P0 items. All six have now been implemented; database-backed E2E and real-device verification remain pending. See [implementation and validation notes](p0-implementation-notes.md). Reports, QR mapping, online menus, and table shifting remain outside this batch.

## Delivery sequence

| Slice | Work | Dependency | Planning estimate |
| --- | --- | --- | --- |
| 1 | Table session icon + hidden item sort order | None | 0.5 day |
| 2 | Desktop composer category navigation | None | 0.5–1 day |
| 3 | Guest cart bottom action + optional instructions | None | 0.5–1 day |
| 4 | New-order sound default | Resolve tone implementation from repository | 0.5–1 day |
| 5 | Admin refresh fallback | Existing sync and notification behavior | 1–1.5 days |
| 6 | Cross-feature verification and fixes | All slices | 0.5–1 day |

Allow approximately 3.5–6 developer days. These are estimates, not commitments; sound selection and browser lifecycle coverage are the main uncertainties. Keep each slice independently reviewable, with its own validation evidence.

## 1. Table icon and menu item ordering

**Files:** `app/src/features/admin-console/TablesOperationsView.tsx`, `app/src/features/menu-management/MenuItemFields.tsx`, `MenuItemManagementView.tsx`, and `helpers.ts` in the same menu-management directory.

- Replace both session uses of `Table2` with a physical table/seating icon available in the installed Lucide package. Preview candidates before choosing; keep the existing size, stroke, and accessible session label.
- Remove the visible numeric sort-order field from both create and edit forms.
- Preserve the existing item order through a hidden form value on edit. The parser currently defaults an absent value to zero, so simply deleting the input would reset order on save.
- Compute a new item's hidden order from the selected category's items, using the existing ordering convention. Recompute if the create category changes. Inspect the existing category-change behavior for edits and preserve it.
- Keep the drag/drop workflow and persistence unchanged.

**Acceptance:** both session icons render clearly; neither item form exposes numeric ordering; editing a reordered item preserves its position after reload; new items have a deterministic position; drag/drop still persists and is reflected in guest menus.

**Verification:** smoke-test icon rendering and create/edit/reorder flows. Add a focused regression check for form submission preserving a nonzero order, where the current test infrastructure permits it.

## 2. Desktop admin category navigation

**Files:** `app/src/features/admin-console/AdminOrderComposerDialog.tsx`, `useAdminOrderComposer.ts`, and the stylesheet defining `menuFloatingNavigator`.

- Start with the existing category pills, category anchors, navigator ref, and jump handler; identify which styles or scroll-container assumptions prevent desktop use.
- Make the navigator available and usable at desktop widths while retaining mobile behavior.
- Ensure category clicks scroll the composer's menu container to the section, active-category tracking follows manual scrolling, and the active pill stays reachable when categories overflow.
- Check search filtering, long category names, and zero/one-category menus. Reconcile active selection when search removes the selected section.

**Acceptance:** keyboard and pointer navigation work at 390px, 768px, and 1440px viewport widths; sections are not obscured by sticky content; search and category jumps preserve selected items and quantities; no horizontal page overflow.

**Verification:** browser smoke tests with multiple categories, overflow, and search. No new unit tests for styling alone.

## 3. Guest cart action and optional instructions

**Files:** `app/src/features/guest-ordering/GuestCartSheet.tsx`, `app/src/components/AppOverlaySheet.tsx`, and guest submission/validation code only if needed.

- Add an optional footer slot to `AppOverlaySheet` so the cart's place-order action stays at the bottom while items and instructions scroll. Existing sheets without a footer retain their layout.
- Give the scrollable body sufficient flex shrink/min-height behavior, and keep the footer visible within the sheet's safe-area and viewport constraints. Verify the on-screen keyboard behavior on a real mobile browser.
- Label the textarea `Instructions for the cafe (optional)` and make the sheet description reflect that choice.
- Keep blank and whitespace-only instructions valid through the existing submission path. Verify existing validation before changing it.
- Preserve empty-cart, preview-mode, pending, error, and success behavior. Keep errors discoverable without scrolling through a long cart; prevent duplicate submissions.

**Acceptance:** a long cart can scroll independently of the submit action; final items are unobscured; blank instructions place an order successfully; supplied instructions reach admin details; pending/preview/empty states disable submission appropriately; mobile keyboard and safe-area behavior remain usable.

**Verification:** extend the existing guest order-validation E2E coverage where necessary; manually check a small viewport, long cart, keyboard open, server error, and repeated taps.

## 4. New-order sound default

**Files:** `app/src/features/admin-notifier/useNotificationSound.ts`, `AdminSoundPrompt.tsx`, `app/src/lib/admin-notification-preferences.ts`, and the sound preference UI/assets discovered during implementation.

**Repository finding:** the inspected hook plays a telephone-ring MP3, allows an environment path override, and has a generated beep fallback. The inspected preference module stores only enabled/disabled. The source plan's assumption of existing selectable tones is not established by these files.

- First search the complete sound settings path for an existing tone registry and selector. If present, make `counter-chime` the default for missing/invalid tone preferences and preserve explicit selections.
- If no selector exists, add a small built-in tone registry and selector using the existing settings surface: `counter-chime` as the default and the current telephone ring as a retained option. Keep the existing enabled/disabled preference compatible.
- Use hosted HTTPS audio URLs for the counter chime and telephone ring, with no audio assets in the repository; use the same selected tone for testing and real alerts.
- Preserve the current environment override behavior, browser unlock flow, stop/confirm controls, and fallback behavior. Define precedence explicitly: deployment override, valid saved tone, then counter chime.
- Ensure stopping or disabling sound also stops generated playback, if the chime uses Web Audio.

**Acceptance:** fresh users hear the counter chime by default; existing explicit tone choices, if found, remain selected; the legacy ring remains selectable; preference survives reload; prompt test and actual order alert match; muted sound stays muted; blocked playback leaves a usable recovery prompt.

**Verification:** focused preference-resolution tests if introducing a tone registry; browser smoke tests for default, retained choice, mute, test/stop, and a real incoming order.

## 5. Admin data refresh reliability

**Files:** `app/src/components/AdminLiveSyncProvider.tsx`; inspect `app/src/lib/live-client.ts` and `admin-api-client.ts` for lifecycle and request behavior. Change them only if the provider cannot meet the requirements alone.

**Repository finding:** WebSocket events already refresh the overview, visibility restoration already triggers a refresh, and overlapping requests are coalesced with a follow-up refresh. There is no visible-tab periodic fallback in the provider.

- Add a 30-second visible-tab fallback using the provider's existing refresh/reconciliation path. Treat the interval as a configurable implementation constant; validate API load before rollout.
- Skip periodic work while hidden, offline, unauthorized, or while a refresh is already in flight. Periodic ticks must not continually enqueue follow-up requests.
- Refresh immediately when returning to the visible tab or recovering browser connectivity. Retain event-driven follow-up refreshes so an event arriving during a fetch is not lost.
- Preserve current overview data after transient failures and retry on the next eligible trigger. Update `lastSyncedAt` only after success.
- Stop timers/listeners on unmount and stop refresh activity after authorization failure. Verify outstanding responses cannot overwrite another cafe's state after a provider reset; add a request-generation guard if needed.
- Route recovered data through existing notice reconciliation so missed orders/service requests are announced once and initial orders are not re-announced.

**Acceptance:** with WebSocket delivery blocked but HTTP available, new orders, service requests, and table state appear by the next eligible fallback refresh; healthy sockets still update promptly; hidden/offline tabs do not poll; visibility/online recovery refreshes promptly; requests do not overlap; retries preserve current data; unauthorized sessions redirect once and stop refreshes; recovered notices are not duplicated.

**Verification:** add focused behavioral coverage for fallback timing, hidden/offline suppression, in-flight requests, transient failure/recovery, auth shutdown, and cleanup. Use browser/E2E coverage if the existing unit setup cannot mount React providers. Test lost socket delivery with working HTTP, a completely offline period, and a rapid cafe/provider reset separately.

## Validation and completion

After each implementation slice, run `npm run typecheck` and `npm run lint`. Run only relevant automated tests for that slice; record commands and results in its review notes. Establish any pre-existing failures before attributing them to the change.

For the final batch, verify these user journeys against the local app and service:

1. Admin creates an order using category navigation, search, and item quantities.
2. Guest submits a long mobile cart with blank instructions, then another with instructions; staff receives each order and the expected sound.
3. Staff edits a reordered menu item, creates an item, and reorders again; ordering survives reload and appears correctly in guest view.
4. Admin remains on a visible page with socket delivery interrupted; HTTP fallback recovers data and notices without duplication.
5. Admin hides/restores the tab, goes offline/online, and loses authorization; each transition has the defined refresh behavior.

Complete the batch when all six P0 items meet their acceptance criteria, required static checks and targeted tests pass, and mobile/browser checks have recorded evidence. No database migration is expected; reassess that assumption if implementation requires a contract change.
