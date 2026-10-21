# P0 implementation and validation

Implemented on 2026-10-05. The scope covers the six items in [the execution plan](p0-execution-plan.md).

## Changes

- Admin composer: pinned search/category controls, category pills that retain their width, accessible active-category state, and scrolling confined to the menu/navigator. Extracted category navigation into a focused hook; the composer hook is now below the repository's 500-line budget.
- New-order sounds: hosted service-bell MP3 is the counter-chime default. The workspace menu offers counter chime, classic ring (a hosted vintage telephone ring), soft bell, and urgent pulse. Choice persists in local storage, updates playback through the existing preference events, and works for both test and real alerts. A deployment sound-path override still takes precedence. Switching tones stops previous playback. All sounds load directly from the Mixkit CDN; no audio files are kept in the repository. Source pages: [service bell](https://mixkit.co/free-sound-effects/bell/) and [vintage telephone ringtone](https://mixkit.co/free-sound-effects/telephone/).
- Guest cart: shared sheet has an optional pinned footer; the cart action and error message stay outside the scrolling body. Instructions are explicitly optional. Existing submission code already trims and accepts blank instructions, so its contract is unchanged. Sheet sizing uses the dynamic viewport and accounts for the bottom safe area.
- Table sessions: replaced both grid-style `Table2` icons with Lucide `Armchair`, a seating icon available in the installed version.
- Menu item forms: numeric ordering is hidden. Edits submit the existing order; new items append after the highest order in the selected category. Existing edit-category behavior and drag/drop persistence are preserved.
- Admin refresh: visible, online tabs refresh every 30 seconds as a fallback. Visibility/online recovery triggers an eligible refresh. Periodic work skips active requests and unauthorized sessions; WebSocket events retain the existing follow-up behavior. Request generations prevent old responses from overwriting another cafe's state or clearing its current request.

## Verification

- `npm run build -w @cafepos/backend-contract`: passed. This is necessary in a fresh checkout before app/service typechecking because the workspace imports built contract declarations.
- `npm run typecheck`: passed across contract, app, and service.
- `npm run lint`: passed across contract, app, and service.
- Targeted Vitest run: 20 tests passed in `admin-refresh-fallback`, `admin-notification-tones`, `menu-item-order`, and `backend-contract-schemas`.
- Isolated Chromium harness using the actual changed components: passed long mobile cart scrolling/pinned action, blank-note callback, pending state, category navigation at 390/768/1440px, keyboard category activation, scroll tracking, search/quantity preservation, sound source selection/mute, refresh fallback, notice deduplication, transient error recovery, hidden/offline suppression, in-flight event follow-up, cafe-switch races, unauthorized shutdown, and unmount cleanup. No browser runtime errors. Sound playback was stubbed to verify source/control behavior; this does not establish audibility or browser permission behavior.
- Hosted sound URLs: all four returned HTTP 200 with `audio/mpeg`; the tone regression tests require HTTPS sources.
- Playwright test discovery: passed for all three targeted database-backed tests. Added blank-instructions mobile submission and missed-order HTTP recovery coverage; updated the existing instructions-label selector.

## Remaining verification

The local test PostgreSQL endpoint (`localhost:5432/cafepos_test`) refused connections. The database-backed tests were discovered but could not be executed. Once the local test database is available, run:

```sh
npm run test:e2e -- tests/e2e/admin-console/refresh-fallback.spec.ts tests/e2e/live-ordering/order-validation.spec.ts
```

Check an actual phone with the keyboard open and a device safe area, and listen to/test notification sounds under the browser's normal audio permission flow. The isolated harness checks layout and client state behavior without validating backend persistence, actual socket delivery, or real audio playback.

Initial checks used Node 24. After switching sounds to hosted URLs, typecheck, lint, and all 20 targeted tests passed on the repository-supported Node 22. Dependency installation introduced no retained package or lockfile changes. No schema migration or API change was required.

## Feedback branch rebase

Rebased the P0 commit onto `origin/feedback`. Kept the incoming category navigator with previous/next controls and the additional sound options, while retaining scoped scrolling, accessible active categories, hosted audio sources, and the counter-chime default. Saved `telephone-ring` and `classic-ring` preferences both resolve to the classic ring option.
