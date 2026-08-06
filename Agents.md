Code organization rules for this repo:

SaaS roadmap source of truth

- For SaaS, tenant, auth/role, provisioning, subscription, support-console, reporting/export,
  production trust, or native hardware work, read the relevant docs in
  `docs/saas-roadmap/` before implementing.
- Start with `docs/saas-roadmap/README.md` and `docs/saas-roadmap/phases-and-features.md`,
  then open the current phase file and any linked phase artifacts.
- Phase 00 architecture decisions live in `docs/saas-roadmap/phase-00/architecture-decisions.md`.
  Follow the documented hybrid tenant URL strategy: current Vercel path-based cafe slugs such as
  `/c/[cafeSlug]/table/[tableId]`, and future cafe subdomains such as
  `https://[cafeSlug].cafepos.in/table/[tableId]`.
- Do not invent a conflicting tenant, auth/session, role, subscription, support, or native bridge
  design without first updating the roadmap decision docs.
- Implement one roadmap milestone or one narrow workflow at a time. Keep tenant isolation,
  backend authorization, tests, and verification attached to the same slice.

Guiding principle

0. Prefer repository best practices over mechanical line-count compliance.
   LOC budgets are guardrails that keep files understandable, not hard blockers.
   A file landing about 50 LOC above a target is acceptable when splitting it would make ownership, behavior, or reviewability worse.
   Treat size as a signal to inspect responsibility boundaries, not as a reason to make random tiny files.
   The real standard is: clear workflow ownership, preserved behavior, testable logic, predictable data flow, and code that future maintainers can navigate without surprises.

Core budgets

1. No React component, hook, helper, client, provider, or type file may exceed 500 LOC.
   If a change would push a file materially past 500 LOC, split before implementing unless the split would be artificial.

2. Route/action files must stay below 150 LOC.
   This applies to `page.tsx`, `layout.tsx`, `route.ts`, and server `actions.ts`.
   Routes/pages should fetch data, validate params, call auth, and render a feature component only.
   Server actions should parse `FormData`, call a feature/service workflow, revalidate, and return state only.
   A small overflow is acceptable for cohesive validation/error handling, but not for SQL, business workflows, or large UI/view-model construction.

3. Backend repository/service files should stay below 350 LOC where practical.
   If they grow, extract row types, mappers, query builders, payload builders, and business orchestration.
   It is better to keep one cohesive repository than to split query fragments so aggressively that behavior becomes harder to trace.

Before changing code

4. Before adding code, check the target file LOC.
   If it is already above budget, do a responsibility scan before adding more code.
   Extract first when the file has mixed responsibilities; otherwise keep the change focused and report the remaining exception.

5. Do a principle scan, not only a line-count scan.
   Treat these as extraction triggers even when the file is under 500 LOC:
   - component has both large JSX and API mutations
   - component has dialogs/sheets plus page rendering
   - component has multiple `renderX` sections
   - component has repeated cards/lists/panels/forms inline
   - component has pure formatting/parsing/calculation helpers inline
   - route/action file builds large payloads or UI-ready view models inline
   - provider/component mixes infrastructure logic with visible UI cards
   If none of these triggers apply, a modest LOC overage is usually less harmful than a premature abstraction.

6. Look for low-hanging reuse before adding parallel code.
   When a new screen or workflow resembles an existing one, first check whether a nearby component,
   hook, helper, or service can be generalized to handle both cases. Prefer one well-named shared
   primitive with options for real variants, such as grouped rows or sortable rows, over separate
   components that duplicate table shells, action bars, drawer wiring, empty states, or row actions.
   Do this when it clearly cuts LOC, preserves behavior, and makes future changes more consistent.

Frontend structure

7. Feature screens must be orchestrators, not god components.
   A screen may hold top-level wiring, but not full dialogs, mutation flows, print flows, receipt builders, chart renderers, or large render sections.

8. Extract by user workflow, not by random helper.
   Examples:
   - `OrderComposer`
   - `ActiveOrdersRail`
   - `TableSessionPanel`
   - `OutCheckPanel`
   - `ReceiptPrintDialog`
   - `TransferToTabDialog`
   - `PurchaseLedger`
   - `VendorDialog`
   - `GuestCartSheet`
   - `DashboardTrendCard`

9. Every workflow gets its own folder when it has state, effects, or mutations:
   `features/<feature>/<workflow>/Component.tsx`
   `features/<feature>/<workflow>/useWorkflow.ts`
   `features/<feature>/<workflow>/types.ts`
   `features/<feature>/<workflow>/helpers.ts`

10. For smaller feature areas, these flat files are acceptable:
   `features/<feature>/Component.tsx`
   `features/<feature>/useFeature.ts`
   `features/<feature>/types.ts`
   `features/<feature>/helpers.ts`
   Keep each file under the LOC budget and split once a file starts owning more than one workflow.

11. Dialogs, sheets, drawers, and modals are separate components.
    If a dialog has more than trivial markup/state, it must be extracted.
    Parent components pass state and callbacks; dialog markup does not live in the page/screen.

12. Repeated UI sections are separate components.
    Lists, cards, rails, panels, menus, summary sections, metric grids, chart blocks, and forms should not be inline in a large screen.

13. Pure functions do not live inside components.
    Formatting, parsing, normalization, grouping, calculation, payload building, filtering, sorting, and label generation go into `helpers.ts`, `mappers.ts`, or `lib/`.

14. Async mutations do not live inline in JSX-heavy components.
    Put API workflows into hooks or feature clients with intention-revealing names.
    Good: `usePurchasesWorkflow`, `useAdminTabs`, `useGuestOrdering`.
    Bad: a 300 LOC component that renders cards and also posts/patches/deletes data.

15. Effects should live where their responsibility belongs.
    - UI sync effects can live in hooks such as `useGuestCustomerTabs`.
    - audio/browser integration can live in hooks such as `useNotificationSound`.
    - provider files may contain state/effects when they are single-purpose infrastructure.
    If a provider also renders visible UI, split the visible UI into components.

16. Keep prop drilling low.
    If many props are only forwarding workflow state/actions, create a feature hook that returns grouped state and `actions`.
    If a child needs many related primitive props, introduce a small typed object or view model.

17. Keep client/server boundaries explicit.
    Client components should own interaction state and browser APIs.
    Server components/routes should own auth checks, data loading, redirects, and cache/revalidation decisions.
    Do not move code across that boundary just to satisfy a LOC target.

Routes, actions, and backend

18. Backend route files must not contain SQL or business workflows.
    Use `routes.ts`, `service.ts`, `repository.ts`, `mappers.ts`, `types.ts`.

19. Route/page files must not contain large render JSX, chart rendering, receipt mapping, or dashboard formatting.
    Move those into `features/<feature>/...` and render one feature view from the route.

20. Server actions must not contain reusable parsing, normalization, cookie helpers, or repeated revalidation sequences inline.
    Move them into `features/<feature>/helpers.ts` or a feature service.

21. Generated or schema-heavy type files should still be kept modular when practical.
    Preserve public imports, but split large maps into grouped type files, for example:
    `database.types.ts`
    `database-tables.types.ts`
    `database-tables.orders.types.ts`
    `database-tables.purchases.types.ts`

22. Auth/session behavior must be deliberate.
    Admin accounts may have multiple active sessions by default.
    Normal logout revokes only the current device/session.
    Use an explicit "log out all devices" workflow for global revocation; do not broadcast global auth invalidation from ordinary logout.
    Refresh-token flows should preserve the intended session model and avoid accidental cross-device logout.

23. Keep API contracts stable.
    Do not change endpoint paths, response shapes, cookie names, token semantics, or public type exports unless the request explicitly includes that product/API change.
    When moving implementation, keep compatibility re-exports where callers already depend on them.

24. Never edit an existing migration file after it may have been applied.
    Treat files in `service/migrations/` as immutable once created or shared.
    Any correction, rollback, cleanup, or follow-up schema/data change must be a new forward migration with the next sequence number.
    This avoids checksum drift and keeps local, staging, and production migration history reproducible.

Styling and UI consistency

25. Global CSS may contain only tokens, resets, app shell, and truly shared primitives.
    Feature-specific CSS must move next to the feature/component or become reusable UI primitives.

26. When creating a new UI component, first check whether the component already exists in
    the shadcn/ui library or in `app/src/components/ui`.
    Use the existing shadcn-style primitive when it exists.
    If it does not exist, create the smallest reasonable component by composing existing
    shadcn-style primitives before adding custom markup or CSS.
    When using any premade component, icon, or pattern from shadcn/ui or elsewhere,
    review and adjust its styling as needed so it conforms to the CafePOS theme,
    including color tokens, borders, hover states, focus rings, spacing, and density.

27. When working near code for a component that could migrate to an existing shadcn/ui
    primitive with minimal changes, ask the user whether they want that migration included.
    Keep the current task focused unless the user approves the nearby migration.

28. Every large refactor must preserve behavior.
    No visual redesign, no product behavior changes, no endpoint changes, unless explicitly requested.

29. Preserve public imports when extracting.
    If callers import `BackendHttpError` from `client.ts`, keep a re-export there after moving the implementation.

30. UI extraction must preserve the current product experience.
    Do not rename labels, rearrange workflows, alter button priority, change empty/loading/error states, or redesign spacing/color while doing structural work unless the user asked for it.

Verification

31. After refactors, run:
   `npm run typecheck`
   `npm run lint`

32. After refactors, run a budget/principle scan:
   - note files materially over 500 LOC
   - note `page.tsx`, `layout.tsx`, `route.ts`, or `actions.ts` materially over 150 LOC
   - explain whether remaining exceptions are cohesive or should be future refactor targets

33. Add tests around extracted pure logic or high-risk workflows when practical.
    Refactors should make behavior easier to test, not just move lines around.

34. Never change product code only to accommodate tests.
    Tests must reflect real product behavior, production constraints, and user workflows.
    If tests fail because their setup is unrealistic, fix the test or test environment.
    Do not weaken security, persistence, validation, timing, routing, or business logic to make a test pass.

35. Report remaining exceptions explicitly.
    A file with `useState` and `useEffect` is acceptable only when it is a focused hook/provider/orchestrator, not a mixed UI + mutation + dialog blob.
    Mention when a LOC exception is intentionally left because the file remains cohesive.
