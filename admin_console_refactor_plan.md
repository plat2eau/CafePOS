# Admin Console Refactor Sub-Plan

## Goal

Reduce `app/src/components/AdminConsole.tsx` from a god component into a thin screen orchestrator.

The target is for normal React components to stay around 500 LOC or less. This is not a hard stop, but any component over that budget must have a clear reason and a follow-up split plan.

## Current State

- `AdminConsole.tsx` is still far above the budget.
- `AdminOrderDialog.tsx` has already been extracted and is within the target range.
- Feature-owned helpers and types now live under `app/src/features/admin-console`.

## Target Shape

```text
app/src/features/admin-console/
  components/
    AdminOrderDialog.tsx
    ActiveOrdersRail.tsx
    TableSessionCard.tsx
    OutCheckCard.tsx
    RemoveOrderItemDialog.tsx
    KotPrintDialog.tsx
    SettlementDialog.tsx
    TransferToTabDialog.tsx
  hooks/
    useAdminOrderComposer.ts
    useAdminSettlement.ts
    useAdminPrintActions.ts
  lib/
    admin-console-helpers.ts
  types.ts
```

## Milestone 1: Extract Bounded Dialogs

Goal: move standalone dialogs out of `AdminConsole.tsx` without changing behavior.

Scope:

- `RemoveOrderItemDialog`
- `KotPrintDialog`
- `SettlementDialog`
- `TransferToTabDialog`

Acceptance criteria:

- Each extracted dialog stays around 500 LOC or less.
- `AdminConsole.tsx` loses several hundred lines of JSX.
- All existing state and handlers can remain in `AdminConsole` for this milestone.
- `npm run lint` passes.
- `npm run typecheck` passes.

## Milestone 2: Extract Service Cards

Goal: split active service rendering into focused card components.

Scope:

- `TableSessionCard`
- `OutCheckCard`
- shared order-list rendering where useful

Acceptance criteria:

- `AdminConsole.tsx` no longer maps large JSX blocks inline for sessions and out checks.
- Table and out-check cards are independently readable and under the component budget.

## Milestone 3: Extract Active Orders Rail

Goal: move the active orders carousel into a focused component.

Scope:

- active orders header
- carousel controls
- order card rendering

Acceptance criteria:

- carousel refs and scroll handlers are either localized or passed explicitly.
- `AdminConsole.tsx` no longer owns the active orders JSX.

## Milestone 4: Extract Workflow Hooks

Goal: move state orchestration out of the screen component.

Scope:

- `useAdminOrderComposer`
- `useAdminSettlement`
- `useAdminPrintActions`
- possibly `useAdminTabsTransfer`

Acceptance criteria:

- `AdminConsole.tsx` becomes a composition layer.
- State groups are named by workflow instead of being a flat list of dozens of `useState` calls.

## Milestone 5: Final Screen Budget

Goal: make `AdminConsole.tsx` a screen orchestrator.

Acceptance criteria:

- Short-term: `AdminConsole.tsx` below 1,000 LOC.
- Final target: `AdminConsole.tsx` around 400-500 LOC.
- No extracted component exceeds the budget without a documented reason.
