# Phase 04: Enterprise Product UX and Owner Operations

## Goal

Make CafePOS intuitive and self-service for cafe owners and admins, with a maintainable enterprise
UI foundation. After this phase, normal cafe setup and daily management should not require manual
database edits.

## Product Experience Direction

The signed-in product should feel like an operations console, not a landing page.

Key qualities:

- Quiet, professional visual style.
- Clear navigation between daily operations, management, reporting, settings, and account areas.
- Fast repeated workflows for counter staff.
- Owner/admin workflows that are obvious without training.
- Consistent forms, dialogs, tables, status badges, empty states, and destructive confirmations.
- Tablet-friendly layouts for real cafe usage.

## Information Architecture

Recommended signed-in areas:

- `Dashboard`: sales, active sessions, operational snapshot.
- `Orders`: active orders, service requests, KOT/receipt actions.
- `Tables`: table sessions and table management.
- `Tabs`: customer tabs and outstanding balances.
- `Purchases`: vendor and purchase ledger.
- `Menu`: categories, items, availability, pricing.
- `Staff`: invites, roles, deactivation.
- `Reports`: daily sales, item sales, exports.
- `Settings`: cafe profile, receipt, payments, tax, table QR setup.
- `Support`: help/status links, only if useful for early pilots.

Staff users should see a reduced navigation surface focused on daily operations.

## UI System Workstreams

### 1. SaaS App Shell

- Add a durable admin shell with left navigation and top context bar.
- Show cafe name, current role, connection state, and profile menu.
- Make mobile/tablet navigation practical for counter use.
- Keep route files as thin screen assemblers.

### 2. Management Tables and Forms

Create consistent reusable patterns for:

- data table headers
- row actions
- search/filter controls
- empty states
- loading states
- field validation
- save/cancel action bars
- destructive confirmations

Avoid one-off styling in every feature.

### 3. Dialog and Mutation Patterns

- Extract all non-trivial dialogs into feature components.
- Put mutation state into feature hooks.
- Use typed request/response schemas from `packages/backend-contract`.
- Use clear success/error messages without exposing implementation details.

### 4. Permission-Aware UI

- Hide actions the role cannot perform.
- Show useful read-only states where staff need context.
- Never rely on hidden UI for authorization.
- Keep unauthorized backend responses clear and consistent.

## Owner/Admin Workflows

### Cafe Settings

Owner/admin can edit:

- cafe name
- address
- phone
- receipt header/footer
- UPI/payment details
- tax/GST label and number if needed
- timezone and currency if supported

### Menu Management

Owner/admin can:

- create/edit/deactivate categories
- create/edit/deactivate items
- set sort order
- configure base price
- configure half/full pricing
- toggle availability
- search/filter menu items

### Table Management

Owner/admin can:

- create/edit/deactivate tables
- set display label
- view/copy QR path for each table
- copy stable globally unique `/q/[token]` links generated automatically, with legacy links preserved
- attach multiple printed UUIDs or `/q/<UUID>` links to a table via QR mappings
- download a QR PNG for the current path
- print QR pages later
- prevent deletion when historical data exists

### Staff Management

Owner can:

- invite staff/admin users
- resend invitation
- change role
- deactivate membership
- see last activity

Admin may view staff and perform limited actions if product policy allows it.

## Maintainability Rules

- Feature screens orchestrate; workflow logic lives in hooks/services.
- Dialogs, tables, rails, panels, and repeated cards are separate components.
- Pure formatting and validation helpers live outside components.
- Route files remain below route/action budgets where practical.
- Large workflows use folders such as:

```text
app/src/features/menu-management/
app/src/features/table-management/
app/src/features/staff-management/
app/src/features/cafe-settings/
```

## Test Strategy

- E2E tests for owner editing cafe settings.
- E2E tests for admin menu/category/item management.
- E2E tests for table creation/deactivation.
- E2E tests for staff invite/deactivate/change-role.
- Unit tests for pure validators and payload builders.
- Accessibility checks for dialogs/forms where practical.

## Medium-Reasoning Milestones

### Milestone 04A: Add SaaS App Shell

Goal:

- Create the signed-in shell with navigation, top context, cafe name/status, and profile controls.

Stop when:

- Existing admin screens render inside the shell without workflow changes.
- Staff/admin/owner navigation visibility is role-aware.

Verify:

- Smoke test desktop and tablet/mobile layouts.

### Milestone 04B: Standardize Management UI Patterns

Goal:

- Add or document reusable patterns for management lists, row actions, filters, forms, dialogs,
  empty states, and loading states.

Stop when:

- New owner/admin screens can reuse these patterns instead of inventing local UI each time.

Verify:

- Build one small example screen or component using the pattern.

### Milestone 04C: Cafe Settings Screen

Goal:

- Let owner/admin manage cafe profile, receipt, payment, tax, timezone, and currency settings.

Stop when:

- Settings load, validate, save, and show clear errors.

Verify:

- Tests cover successful save and invalid input.

### Milestone 04D: Menu Category Management

Goal:

- Let owner/admin create, edit, sort, and deactivate menu categories.

Stop when:

- Category mutations are tenant-scoped and role-checked.

Verify:

- Tests cover create/edit/deactivate and staff denial.

### Milestone 04E: Menu Item Management

Goal:

- Let owner/admin create, edit, price, sort, search, and toggle availability for menu items.

Stop when:

- Item mutations validate category ownership and preserve historical orders.

Verify:

- Tests cover tenant isolation and invalid category ownership.

### Milestone 04F: Table Management

Goal:

- Let owner/admin create, edit, deactivate, and view QR paths for tables.

Stop when:

- Duplicate table IDs are allowed across cafes but not inside one cafe.
- Deactivation does not break historical data.

Verify:

- Tests cover duplicate table IDs across cafes and same-cafe duplicate rejection.

### Milestone 04G: Staff Management

Goal:

- Let owners invite, change role, and deactivate staff/admin memberships.

Stop when:

- Owner-only mutations are enforced by the backend.
- Deactivated staff lose cafe access.

Verify:

- Tests cover invite/change/deactivate and current-session behavior.

## Success Criteria

- Owners/admins can manage settings, menu, tables, and staff without SQL or config file edits.
- Staff users see only workflows appropriate for staff.
- The app shell is consistent across admin screens.
- Form validation is clear and consistent.
- New workflows follow feature-folder ownership and file-size guardrails.
- No product workflow relies on manual database updates for pilot onboarding after provisioning.
- `npm run typecheck`, `npm run lint`, and relevant e2e tests pass.

## Risks

- Redesigning daily POS screens too aggressively can slow down counter staff.
- Building management screens without shared table/form patterns can create maintenance drag.
- Letting settings sprawl into one giant component can recreate the god-component problem.
- Staff UI hiding alone is not security; backend role checks must already exist.

## Out of Scope

- Automated subscription billing.
- Full support console.
- Native printer bridge.
- Multi-location support.
