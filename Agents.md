Code organization rules for this repo:

1. No React component file may exceed 500 LOC.
   If a change would push a file past 500 LOC, split before implementing.

2. Route files must stay below 150 LOC.
   Routes/pages should fetch data, validate params, and render a feature component only.

3. Feature screens must be orchestrators, not god components.
   A screen may hold top-level wiring, but not full dialogs, mutation flows, print flows, or large render sections.

4. Extract by user workflow, not by random helper.
   Examples: OrderComposer, ActiveOrdersRail, TableSessionPanel, OutCheckPanel, ReceiptPrintDialog, TransferToTabDialog.

5. Every workflow gets its own folder when it has state or mutations:
   `features/<feature>/<workflow>/Component.tsx`
   `features/<feature>/<workflow>/useWorkflow.ts`
   `features/<feature>/<workflow>/types.ts`
   `features/<feature>/<workflow>/helpers.ts`

6. Pure functions do not live inside components.
   Formatting, parsing, normalization, calculation, payload building, and filtering go into `lib/` or `helpers.ts`.

7. Async mutations do not live inline in JSX-heavy components.
   Put API workflows into hooks or feature clients with intention-revealing names.

8. Dialogs are separate components.
   If a dialog has more than trivial markup/state, it must be extracted.

9. Repeated UI sections are separate components.
   Lists, cards, rails, panels, menus, summary sections, and forms should not be inline in a large screen.

10. Global CSS may contain only tokens, resets, app shell, and truly shared primitives.
    Feature-specific CSS must move next to the feature/component or become reusable UI primitives.

11. Backend route files must not contain SQL or business workflows.
    Use `routes.ts`, `service.ts`, `repository.ts`, `mappers.ts`, `types.ts`.

12. Backend repository files should stay below 350 LOC where practical.
    If they grow, extract row types, mappers, query builders, and business orchestration.

13. Before adding code, check the target file LOC.
    If it is already above budget, the first step is extraction, not adding more code.

14. Every large refactor must preserve behavior.
    No visual redesign, no product behavior changes, unless explicitly requested.

15. Add tests around extracted pure logic or high-risk workflows.
    Refactors should make behavior easier to test, not just move lines around.