Code organization rules for this repo:

Core budgets

1. No React component, hook, helper, client, provider, or type file may exceed 500 LOC.
   If a change would push a file past 500 LOC, split before implementing.

2. Route/action files must stay below 150 LOC.
   This applies to `page.tsx`, `layout.tsx`, `route.ts`, and server `actions.ts`.
   Routes/pages should fetch data, validate params, call auth, and render a feature component only.
   Server actions should parse `FormData`, call a feature/service workflow, revalidate, and return state only.

3. Backend repository/service files should stay below 350 LOC where practical.
   If they grow, extract row types, mappers, query builders, payload builders, and business orchestration.

Before changing code

4. Before adding code, check the target file LOC.
   If it is already above budget, the first step is extraction, not adding more code.

5. Do a principle scan, not only a line-count scan.
   Treat these as extraction triggers even when the file is under 500 LOC:
   - component has both large JSX and API mutations
   - component has dialogs/sheets plus page rendering
   - component has multiple `renderX` sections
   - component has repeated cards/lists/panels/forms inline
   - component has pure formatting/parsing/calculation helpers inline
   - route/action file builds large payloads or UI-ready view models inline
   - provider/component mixes infrastructure logic with visible UI cards

Frontend structure

6. Feature screens must be orchestrators, not god components.
   A screen may hold top-level wiring, but not full dialogs, mutation flows, print flows, receipt builders, chart renderers, or large render sections.

7. Extract by user workflow, not by random helper.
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

8. Every workflow gets its own folder when it has state, effects, or mutations:
   `features/<feature>/<workflow>/Component.tsx`
   `features/<feature>/<workflow>/useWorkflow.ts`
   `features/<feature>/<workflow>/types.ts`
   `features/<feature>/<workflow>/helpers.ts`

9. For smaller feature areas, these flat files are acceptable:
   `features/<feature>/Component.tsx`
   `features/<feature>/useFeature.ts`
   `features/<feature>/types.ts`
   `features/<feature>/helpers.ts`
   Keep each file under the LOC budget and split once a file starts owning more than one workflow.

10. Dialogs, sheets, drawers, and modals are separate components.
    If a dialog has more than trivial markup/state, it must be extracted.
    Parent components pass state and callbacks; dialog markup does not live in the page/screen.

11. Repeated UI sections are separate components.
    Lists, cards, rails, panels, menus, summary sections, metric grids, chart blocks, and forms should not be inline in a large screen.

12. Pure functions do not live inside components.
    Formatting, parsing, normalization, grouping, calculation, payload building, filtering, sorting, and label generation go into `helpers.ts`, `mappers.ts`, or `lib/`.

13. Async mutations do not live inline in JSX-heavy components.
    Put API workflows into hooks or feature clients with intention-revealing names.
    Good: `usePurchasesWorkflow`, `useAdminTabs`, `useGuestOrdering`.
    Bad: a 300 LOC component that renders cards and also posts/patches/deletes data.

14. Effects should live where their responsibility belongs.
    - UI sync effects can live in hooks such as `useGuestCustomerTabs`.
    - audio/browser integration can live in hooks such as `useNotificationSound`.
    - provider files may contain state/effects when they are single-purpose infrastructure.
    If a provider also renders visible UI, split the visible UI into components.

15. Keep prop drilling low.
    If many props are only forwarding workflow state/actions, create a feature hook that returns grouped state and `actions`.
    If a child needs many related primitive props, introduce a small typed object or view model.

Routes, actions, and backend

16. Backend route files must not contain SQL or business workflows.
    Use `routes.ts`, `service.ts`, `repository.ts`, `mappers.ts`, `types.ts`.

17. Route/page files must not contain large render JSX, chart rendering, receipt mapping, or dashboard formatting.
    Move those into `features/<feature>/...` and render one feature view from the route.

18. Server actions must not contain reusable parsing, normalization, cookie helpers, or repeated revalidation sequences inline.
    Move them into `features/<feature>/helpers.ts` or a feature service.

19. Generated or schema-heavy type files should still be kept modular when practical.
    Preserve public imports, but split large maps into grouped type files, for example:
    `database.types.ts`
    `database-tables.types.ts`
    `database-tables.orders.types.ts`
    `database-tables.purchases.types.ts`

Styling and UI consistency

20. Global CSS may contain only tokens, resets, app shell, and truly shared primitives.
    Feature-specific CSS must move next to the feature/component or become reusable UI primitives.

21. Every large refactor must preserve behavior.
    No visual redesign, no product behavior changes, no endpoint changes, unless explicitly requested.

22. Preserve public imports when extracting.
    If callers import `BackendHttpError` from `client.ts`, keep a re-export there after moving the implementation.

Verification

23. After refactors, run:
   `npm run typecheck`
   `npm run lint`

24. After refactors, run a budget scan:
   - no `*.ts` / `*.tsx` file over 500 LOC
   - no `page.tsx`, `layout.tsx`, `route.ts`, or `actions.ts` over 150 LOC

25. Add tests around extracted pure logic or high-risk workflows when practical.
    Refactors should make behavior easier to test, not just move lines around.

26. Report remaining exceptions explicitly.
    A file with `useState` and `useEffect` is acceptable only when it is a focused hook/provider/orchestrator, not a mixed UI + mutation + dialog blob.
