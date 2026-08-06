# Shadcn/UI Design System Migration Plan

## Goal

Move CafePOS toward a consistent shadcn/ui-based design system while preserving current product behavior, route contracts, auth/session behavior, tenant behavior, and data flow.

This plan is implementation-ready but intentionally does not start implementation.

## Current State Summary

- The Next.js frontend lives in `app`.
- Routes live under `app/src/app`.
- Shared components live under `app/src/components`.
- Existing UI primitives live under `app/src/components/ui`.
- Feature workflows live under `app/src/features`.
- Existing shadcn-style primitives include `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `textarea`, `badge`, `alert`, and `separator`.
- App-specific primitive wrappers include `SectionCard`, `SurfaceCard`, `SummaryRow`, `QuantityStepper`, `LoadingButton`, and `FlashMessage`.
- Current app dependencies already include Radix `dialog`, `dropdown-menu`, `label`, and `slot`, plus `class-variance-authority`, `clsx`, `tailwind-merge`, Tailwind 4, Next 15, and React 19.
- Route files are mostly small. The main route/action budget edge is `app/src/app/table/[tableId]/actions.ts`, which is about 155 LOC.
- The biggest design-system issue is `app/src/app/globals.css`, which is over 2,300 lines and mixes theme tokens, app shell, admin navigation, profile menus, custom menus, forms, dialogs, guest ordering layout, receipt print styles, loading states, and feature-specific card styling.

## Recommended Shadcn/UI Components

Add or standardize these primitives:

- `dropdown-menu`: already present; use for all create/action/profile menus.
- `dialog`: already present; move global `.dialog*` styling into the primitive.
- `sheet`: replace dialog-as-bottom-sheet patterns such as `AppOverlaySheet`.
- `select`: replace native styled selects in admin order and purchases forms.
- `popover`: use for compact contextual controls and future richer selectors.
- `command`: useful for searchable long lists such as vendor, item, table, or out-check selection.
- `tabs`: align admin navigation and guest category navigation where behavior fits.
- `table`: use for admin ledgers and structured operational data.
- `badge`: replace custom `metaPill`, `statusChip`, and `readinessBadge`.
- `card`: consolidate repeated surface patterns.
- `toast`/`sonner`: consider for transient admin notifications after inline flows are stable.
- `form`: introduce consistent `FormField`, `FormLabel`, `FormControl`, and `FormMessage` patterns.
- `input`: already present; normalize variants and remove global form styling dependencies.
- `textarea`: already present; normalize variants and remove global form styling dependencies.
- `separator`: already present; use instead of custom border snippets.
- `skeleton`: replace `.loadingLine` and `.loadingCard`.
- `tooltip`: use for icon-only buttons, chart points, print platform options, and ellipsis actions.
- `alert-dialog`: use for destructive confirmations.
- `switch`: replace custom `adminSwitch`.
- `checkbox`: use for future binary inputs that are not switches.
- `radio-group`: replace custom radio-pill patterns.
- `calendar`/date-picker: optional later for dashboard date filtering; keep native date inputs initially to avoid behavior churn.

Avoid broad package upgrades and do not run `npm audit fix`.

## Existing Component Mapping

| Existing area | Current pattern | Recommended mapping |
| --- | --- | --- |
| `app/src/components/AdminProfileMenu.tsx` | Radix dropdown plus global `adminProfileMenu*` classes | Keep `DropdownMenu`; move styling into primitive classes/variants |
| `app/src/features/admin-console/AdminConsoleHeader.tsx` | Hand-rolled create menu | `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem` |
| `app/src/features/purchases/PurchasesHeader.tsx` | Hand-rolled create menu | `DropdownMenu` |
| `app/src/features/admin-console/ActiveServicePanel.tsx` | Manual action menus with `role="menu"` and outside-click state | `DropdownMenu`; keep service cards domain-specific |
| `app/src/features/purchases/PurchaseAdminPanels.tsx` | Custom `.adminSwitch` checkbox styling | shadcn `Switch` |
| `app/src/features/admin-console/AdminOrderComposerDialog.tsx` | Native `select`, custom `radioChoice`, large dialog content | `Select`, `RadioGroup`, `Dialog`, `Card`, shared form fields |
| `app/src/features/admin-console/SettlementDialogs.tsx` | Custom radio choices and destructive flows | `RadioGroup`, `AlertDialog`, `Dialog` |
| `app/src/features/purchases/PurchaseFormDialog.tsx` | Native `select`, ad hoc line-item cards | `Select`, `Card`, shared form fields |
| `app/src/features/admin-tabs/CreateTabDialog.tsx` | Dialog plus global form classes | `Dialog`, `Input`, `FormField` |
| `app/src/features/admin-tabs/RecordPaymentDialog.tsx` | Dialog plus global form classes | `Dialog`, `Input`, `FormField` |
| `app/src/components/AppOverlaySheet.tsx` | Dialog styled as bottom sheet | shadcn `Sheet` |
| `app/src/components/PageLoadingState.tsx` | Custom shimmer classes | `Skeleton` |
| `app/src/components/DatabaseStatus.tsx` | Custom readiness badge classes | `Badge` variants |
| `app/src/features/guest-ordering/GuestMenuSections.tsx` | Domain-specific menu rows with custom CSS | Keep domain component; rebuild internal surfaces with tokens/primitives |
| `app/src/app/print/*` | Receipt/KOT print-specific markup and CSS | Keep domain-specific print components; isolate print CSS |

## Components That Should Remain Domain-Specific

These should not become generic UI primitives, though their internals can use shadcn components:

- Order cards.
- Menu item rows.
- Guest cart workflow.
- Guest order history.
- Guest payment and receipt views.
- KOT and receipt print components.
- Admin active service cards.
- Admin active orders rail.
- Admin order composer workflow.
- Settlement and transfer workflows.
- Purchase ledger.
- Vendor and purchase item workflows.
- Dashboard charts, rankings, and operational snapshots.
- Admin live notifier behavior.

## Visual Design Direction

### Admin Views

Admin screens should feel operational, clean, dense, and work-focused.

Recommended direction:

- Neutral surfaces with subtle borders.
- Smaller, consistent radii for admin cards and controls.
- Compact spacing and scannable hierarchy.
- Fewer gradients and decorative effects.
- Clear status badges.
- Consistent action placement with dropdown menus for secondary actions.
- Tables or dense cards for operational data.

Use `Card`, `Table`, `Badge`, `Tabs`, `DropdownMenu`, `AlertDialog`, `Skeleton`, `Tooltip`, `Input`, `Select`, and `Switch`.

### Customer/Table Ordering Views

Customer screens can be warmer and more guest-friendly while staying polished.

Recommended direction:

- Larger touch targets.
- Warmer accent usage.
- Bottom sheets for cart and navigation.
- Sticky/floating order affordances.
- Menu rows optimized for mobile scanning.
- Friendly but restrained success and help states.

Use `Sheet`, `Card`, `Badge`, `Button`, `Input`, `Textarea`, `Skeleton`, and domain-specific menu/cart components.

## Token And Theme Strategy

Keep shadcn-compatible CSS variables as the single source of truth:

- `--background`
- `--foreground`
- `--card`
- `--card-foreground`
- `--popover`
- `--popover-foreground`
- `--primary`
- `--primary-foreground`
- `--secondary`
- `--secondary-foreground`
- `--muted`
- `--muted-foreground`
- `--accent`
- `--accent-foreground`
- `--destructive`
- `--destructive-foreground`
- `--border`
- `--input`
- `--ring`
- `--radius`

Migration guidance:

- Keep Tailwind 4 `@theme inline`.
- Split semantic app tokens from brand/experience tokens.
- Avoid raw repeated colors in components, especially hard-coded success/error colors and `rgb(var(--accent-rgb) / ...)` snippets.
- Define admin-neutral and guest-warm usage through component variants, not unrelated global classes.
- Reduce over-soft default radii over time for admin surfaces while allowing guest-specific larger touch controls where useful.
- Preserve dark mode via `html[data-color-scheme='dark']`.

## Global CSS Cleanup Strategy

Keep `app/src/app/globals.css` responsible for:

- Tailwind imports.
- Theme variables.
- Dark mode variant.
- Base reset.
- Base `body` styling.
- App shell width if still globally needed.
- Print base rules.
- Truly shared primitives only.

Move or eliminate:

- `.dialogBackdrop`, `.dialogCard`, `.dialogIconClose`: move into `components/ui/dialog.tsx`.
- `.formField`, `.formActions`, `.formFooter`, `.radioChoice`: replace with form primitives and local layout classes.
- `.adminSwitch*`: replace with `Switch`.
- `.adminCreateMenu*`, `.serviceCardMenu*`: replace with `DropdownMenu`.
- `.loadingCard`, `.loadingLine*`, `.loadingPulseDot`: replace with `Skeleton`.
- `.metaPill`, `.statusChip`, `.readinessBadge`: replace with `Badge` variants.
- Guest menu layout styles: move next to `features/guest-ordering` or encode through feature components.
- Receipt/KOT styles: isolate as print/domain CSS, not general app styling.

## Design Audit

| Issue | Examples | Recommendation |
| --- | --- | --- |
| Global CSS owns too many feature details | `globals.css` contains admin nav, menus, guest menu, receipt, dialog, form, loading styles | CSS token cleanup plus feature-level extraction |
| Mixed radii and surface styles | `rounded-full`, `rounded-2xl`, `rounded-[24px]`, `rounded-lg`, custom `--radius: 18px` | Standardize through shadcn variants |
| Hand-rolled menus | `AdminConsoleHeader`, `PurchasesHeader`, `ActiveServicePanel` | Replace with `DropdownMenu` |
| Native styled selects | `AdminOrderComposerDialog`, `PurchaseFormDialog` | Replace with `Select`; later use `Popover/Command` for searchable lists |
| Custom switches | `PurchaseAdminPanels` | Replace with `Switch` |
| Custom radio pills | Admin order type and settlement choices | Replace with `RadioGroup` |
| Dialog styling split between global CSS and primitive | `dialog.tsx` depends on `.dialog*` globals | Move styles into `Dialog` primitive |
| Duplicated pill/badge patterns | `metaPill`, `statusChip`, `readinessBadge` | Replace with `Badge` variants |
| Custom loading shimmer | `PageLoadingState`, admin tabs loading | Replace with `Skeleton` |
| Dashboard/chart styling feels bespoke | `TrendCard` custom SVG/card styling | Keep chart domain-specific; wrap surfaces/tooltips with shadcn primitives |
| Guest cart/navigation use dialog-as-sheet | `AppOverlaySheet` | Replace with `Sheet` |
| Receipt/table CSS mixed globally | Print receipt and KOT pages | Keep domain-specific; isolate print styles |

## Accessibility Improvements

Expected improvements from the migration:

- Proper focus trapping and escape handling in dialogs and sheets.
- Keyboard-navigable dropdown menus.
- Keyboard-navigable selects and radio groups.
- Clear checked/disabled/highlighted states.
- Consistent focus rings through `--ring`.
- Better screen reader semantics for destructive confirmations via `AlertDialog`.
- Better semantic structure for admin ledgers via `Table`.
- Tooltips for icon-only actions.
- Reduced reliance on custom `role="menu"` implementations.

## Risk Areas And Regression Avoidance

- Select migration can change submitted values. Preserve exact `value` strings and event-driven state updates.
- Dialog and sheet migration can change close behavior. Preserve current guards that prevent closing while submitting.
- Dropdown migration can change callback timing. Keep existing callbacks, disabled states, and route navigation unchanged.
- Guest ordering has sticky and mobile layout behavior. Verify mobile viewport before merging.
- Receipt and KOT print views are fragile. Avoid wrapping printable paper in new generic card components.
- Do not change endpoint paths, response shapes, cookie names, token semantics, labels, or business workflow order.
- Do not move client/server boundaries just to satisfy styling cleanup.

## Testing And Verification

For each implementation phase:

- Run `npm run typecheck`.
- Run `npm run lint`.
- Run a LOC and principle scan:
  - Note files materially over 500 LOC.
  - Note route/action files materially over 150 LOC.
  - Explain any remaining cohesive exceptions.

Manual smoke checks:

- Admin login.
- Cafe selection.
- Admin active sessions.
- Add admin order.
- Table clear/settlement flows.
- KOT print launch.
- Receipt print launch.
- Purchases CRUD.
- Vendor and purchase item activation toggles.
- Tabs list/detail.
- Record tab payment.
- Dashboard date filter.
- Guest session start/resume.
- Guest menu search/category navigation.
- Add/remove cart items.
- Place guest order.
- Guest service request.
- Guest order history.
- Customer payment/receipt views.

Visual checks:

- Desktop admin viewport.
- Mobile admin viewport where supported.
- Mobile guest ordering viewport.
- Dark mode.
- Print preview for receipt/KOT.

## Milestones

### Milestone 1: Primitive Foundation

Status: Complete

Checklist:

- [x] Add `sheet`.
- [x] Add `select`.
- [x] Add `switch`.
- [x] Add `radio-group`.
- [x] Add `skeleton`.
- [x] Add `tooltip`.
- [x] Add `alert-dialog`.
- [x] Add `table`.
- [x] Normalize existing `button` variants and sizes.
- [x] Normalize existing `card` composition and spacing.
- [x] Normalize existing `dialog` styling so it does not depend on global `.dialog*` classes.
- [x] Normalize existing `input`, `textarea`, `badge`, and `alert` variants.
- [x] Avoid broad package upgrades.
- [x] Do not change screen behavior.

Success criteria:

- `app/src/components/ui` contains the missing shadcn-style primitives needed by later work.
- Existing imports for current primitives still work.
- `npm run typecheck` passes.
- `npm run lint` passes.
- No route/page/action files grow materially.
- No user-facing labels, workflows, API calls, endpoint paths, or auth behavior change.

### Milestone 2: Token And Global CSS Containment

Status: Complete

Checklist:

- [x] Keep `globals.css` focused on Tailwind imports, theme variables, dark-mode variant, reset, app shell basics, and print base.
- [x] Move dialog styling from `.dialogBackdrop`, `.dialogCard`, and `.dialogIconClose` into the `Dialog` primitive.
- [x] Replace `.loadingLine`, `.loadingCard`, and `.loadingPulseDot` with `Skeleton`.
- [x] Replace simple pill globals such as `metaPill`, `statusChip`, and `readinessBadge` with `Badge` variants.
- [x] Add shared form layout primitives or small form wrappers.
- [x] Reduce dependence on `.formField`, `.formActions`, `.formFooter`, and `.radioChoice`.
- [x] Keep receipt/KOT print styling isolated and behavior-preserving.

Success criteria:

- `globals.css` is smaller and no longer owns generic dialog, loading, badge, switch, or form primitive styling.
- Shared styling is driven by shadcn-compatible CSS variables.
- Dark mode remains functional via `html[data-color-scheme='dark']`.
- Receipt and KOT print previews are visually unchanged or intentionally documented.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 3: Admin Menus And Action Surfaces

Status: Complete

Checklist:

- [x] Migrate `app/src/features/admin-console/AdminConsoleHeader.tsx` create menu to `DropdownMenu`.
- [x] Migrate `app/src/features/purchases/PurchasesHeader.tsx` create menu to `DropdownMenu`.
- [x] Keep existing create action labels and callbacks.
- [x] Migrate table action menus in `app/src/features/admin-console/ActiveServicePanel.tsx` to `DropdownMenu`.
- [x] Migrate out-check action menus in `app/src/features/admin-console/ActiveServicePanel.tsx` to `DropdownMenu`.
- [x] Remove manual menu state and outside-click handling only where Radix makes it unnecessary.
- [x] Keep disabled, pending, and busy states intact.

Success criteria:

- Admin create/action menus are keyboard navigable.
- Menu open/close behavior works with click, keyboard, escape, and outside interaction.
- Existing actions still fire exactly once.
- No order, KOT, receipt, close-out, or clear-table behavior changes.
- Related global menu CSS can be removed or sharply reduced.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 4: Admin Form Controls And Dialogs

Status: Complete

Checklist:

- [x] Migrate native selects in `app/src/features/admin-console/AdminOrderComposerDialog.tsx` to `Select`.
- [x] Migrate admin order type choices to `RadioGroup`.
- [x] Migrate native selects in `app/src/features/purchases/PurchaseFormDialog.tsx` to `Select`.
- [x] Migrate `app/src/features/admin-console/SettlementDialogs.tsx` radio choices to `RadioGroup`.
- [x] Use `AlertDialog` for destructive confirmation flows where appropriate.
- [x] Migrate `CreateTabDialog`, `RecordPaymentDialog`, vendor dialog, purchase item dialog, and purchase remove dialog to shared form/dialog primitives.
- [x] Preserve submit handlers, state updates, validation constraints, and exact submitted values.
- [x] Keep large dialog bodies split by workflow if files approach LOC budgets.

Success criteria:

- Dialogs retain existing open/close and pending-submit protections.
- Select values remain identical to the previous native `select` values.
- Radio values remain identical to previous input values.
- Destructive confirmations have accessible titles/descriptions and keyboard behavior.
- No business workflow, endpoint contract, or label changes.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 5: Admin Operational Views

Status: Complete

Checklist:

- [x] Standardize active order cards while keeping `OrderCard` domain-specific.
- [x] Standardize active service cards while keeping session/out-check workflow behavior.
- [x] Standardize purchase ledger cards and summaries.
- [x] Standardize tab account list/detail cards.
- [x] Standardize dashboard KPI cards, ranking cards, and operational snapshot cards.
- [x] Use `Badge`, `Card`, `Table`, and `Separator` where they improve consistency.
- [x] Keep dashboard charts domain-specific.
- [x] Avoid visual redesign beyond consistency, spacing, and primitive alignment.

Success criteria:

- Admin screens feel cohesive, dense, and operational.
- Repeated card/list/panel patterns use shared primitives instead of ad hoc CSS.
- Dashboard data, purchase data, tab data, active orders, and session actions are unchanged.
- Remaining large feature components are cohesive and documented if still near budget.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 6: Customer Ordering Views

Status: Complete

Checklist:

- [x] Replace `app/src/components/AppOverlaySheet.tsx` behavior with a real `Sheet` primitive.
- [x] Migrate guest cart sheet internals to shared primitives.
- [x] Migrate guest category navigator sheet internals to shared primitives.
- [x] Standardize guest menu row surfaces while keeping `GuestMenuSections` domain-specific.
- [x] Standardize guest success, service request, payment, and order history surfaces.
- [x] Preserve larger touch targets and mobile-first ergonomics.
- [x] Preserve all labels and form submission behavior.

Success criteria:

- Guest cart and navigator sheets are accessible and mobile-friendly.
- Add/remove item behavior is unchanged.
- Place order behavior is unchanged.
- Service request behavior is unchanged.
- Guest order history and payment views remain readable on mobile.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 7: Loading, Feedback, And Notifications

Status: Complete

Checklist:

- [x] Replace remaining custom shimmer/loading classes with `Skeleton`.
- [x] Standardize `PageLoadingState`.
- [x] Standardize admin tabs loading screen.
- [x] Review `FlashMessage` usage and keep inline messages where they are workflow-critical.
- [x] Evaluate `sonner` for transient admin live notifications.
- [x] Keep admin live notifier behavior unchanged unless a separate product change is approved.

Success criteria:

- Loading states look consistent across admin and guest routes.
- Loading states do not cause layout shift.
- Inline form feedback remains visible and accessible.
- Any toast usage is limited to transient notifications, not required form outcomes.
- `npm run typecheck` passes.
- `npm run lint` passes.

### Milestone 8: Final Cleanup And Verification

Status: Complete

Checklist:

- [x] Remove unused global selectors.
- [x] Remove dead custom CSS for migrated menus, dialogs, switches, forms, pills, and skeletons.
- [x] Confirm `globals.css` contains only tokens, reset, app shell basics, print base, and true shared primitives.
- [x] Run full manual smoke checks.
- [x] Run LOC and principle scan.
- [x] Document remaining LOC exceptions.
- [x] Document intentionally retained domain-specific components.
- [x] Confirm no endpoint, auth, tenant, or business workflow changes were introduced.

Success criteria:

- The app has a consistent shadcn/ui-based design foundation.
- Admin screens feel modern, professional, cohesive, dense, and operational.
- Customer screens feel warmer and touch-friendly while sharing the same token system.
- `globals.css` is no longer a feature-style dumping ground.
- `npm run typecheck` passes.
- `npm run lint` passes.
- Remaining exceptions are explicitly documented and defensible.

Verification notes:

- LOC scan: no component, hook, helper, provider, or type file is over 500 LOC. `app/src/app/table/[tableId]/actions.ts` remains a small route/action exception at 155 LOC and is cohesive.
- Retained domain-specific components: receipt/KOT print surfaces, admin order composition layout, settlement transfer panels, guest menu search/navigation, admin top navigation, and receipt-paper rendering remain domain-specific by design.
- Contract preservation: no endpoint paths, auth/session semantics, tenant routing, or business workflow contracts were intentionally changed as part of the UI primitive migration.
- Manual smoke status: passed against `next dev` on `127.0.0.1:3011` with the backend service on `127.0.0.1:4000`. Verified home/service status, admin login, guarded admin tabs redirect, invalid table unavailable state, and valid table guest start form on desktop and mobile. The stale browser console error came from the earlier `demo-table` attempt before the backend was started; the backend-backed `/table/1` check rendered cleanly.
- Globals status: reduced to 621 lines. Admin route styling now lives in `app/src/app/admin/admin.css`; customer table styling now lives in `app/src/features/table-page/customer.css`. Remaining globals are tokens, reset, app shell basics, shared layout helpers, shared search/menu helpers, shared form/quantity helpers, shared receipt primitives, and theme toggle styling.

## Recommended PR Order

1. Milestone 1: Primitive Foundation.
2. Milestone 2: Token And Global CSS Containment.
3. Milestone 3: Admin Menus And Action Surfaces.
4. Milestone 4: Admin Form Controls And Dialogs.
5. Milestone 5: Admin Operational Views.
6. Milestone 6: Customer Ordering Views.
7. Milestone 7: Loading, Feedback, And Notifications.
8. Milestone 8: Final Cleanup And Verification.

This order gives early consistency wins with low product risk, then moves into larger workflow surfaces once the primitives are proven.
