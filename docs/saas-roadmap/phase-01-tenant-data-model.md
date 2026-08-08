# Phase 01: Tenant Data Model

## Goal

Introduce a real tenant data model while requiring product flows to resolve an explicit cafe
context. This phase creates the database backbone for SaaS isolation.

## Core Design

CafePOS should use one shared Postgres database with strict `cafe_id` ownership on business data.
The service remains the primary data boundary. The database should also make accidental
cross-cafe relationships difficult through foreign keys and indexes.

## New Tables

### `cafes`

Represents one cafe tenant.

Suggested fields:

- `id uuid primary key`
- `slug text not null`
- `name text not null`
- `status text not null`
- `created_at timestamptz not null`
- `updated_at timestamptz not null`

Suggested statuses:

- `setup`
- `trialing`
- `active`
- `past_due`
- `disabled`

### `cafe_settings`

Stores operational and receipt settings.

Suggested fields:

- `cafe_id uuid primary key references cafes(id)`
- `display_name text`
- `address text`
- `phone text`
- `receipt_header text`
- `receipt_footer text`
- `upi_id text`
- `tax_registration_label text`
- `tax_registration_number text`
- `currency_code text not null default 'INR'`
- `timezone text not null default 'Asia/Kolkata'`
- `created_at timestamptz not null`
- `updated_at timestamptz not null`

### `cafe_memberships`

Links global admin users to cafes.

Suggested fields:

- `id uuid primary key`
- `cafe_id uuid not null references cafes(id)`
- `user_id uuid not null references admin_users(id)`
- `role text not null`
- `status text not null`
- `created_at timestamptz not null`
- `updated_at timestamptz not null`

Suggested roles:

- `owner`
- `admin`
- `staff`

Suggested membership statuses:

- `invited`
- `active`
- `deactivated`

## Existing Table Migration

Add `cafe_id` to all business-owned tables.

Required:

- `tables`
- `menu_categories`
- `menu_items`
- `table_sessions`
- `out_checks`
- `orders`
- `order_items`
- `service_requests`
- `vendors`
- `purchase_items`
- `purchases`
- `purchase_lines`
- `tab_accounts`
- `tab_charges`
- `tab_payments`

Auth tables should be handled deliberately:

- `admin_users` becomes global identity.
- `admin_sessions` remains user/session scoped.
- `cafe_memberships` owns cafe-specific role.
- Transitional compatibility may keep `admin_users.role` briefly, but new authorization should
  read from memberships.

## Key Database Decisions

### Table IDs

Current table routes use a text `tableId`. In a SaaS system, different cafes must be able to have
the same human table IDs such as `1`, `2`, `A1`, or `patio-1`.

Recommended migration direction:

- Treat `tables.id` as a cafe-local public table key.
- Change uniqueness from global `tables.id` to `(cafe_id, id)`.
- Add composite foreign keys from table-owned rows back to `(cafe_id, table_id)`.
- Use current Vercel guest URLs such as `/c/[cafeSlug]/table/[tableId]`.
- Support future branded guest URLs such as `https://[cafeSlug].cafepos.in/table/[tableId]`.

This is more work than forcing globally unique table IDs, but it is the enterprise-safe design.

### Natural Keys

Any currently global unique business key should become tenant-local:

- `tab_accounts.phone` should become unique by `(cafe_id, phone)`.
- Menu category/item IDs should become unique by `(cafe_id, id)`.
- Vendor and purchase item names can be indexed per cafe for search and validation.

### Foreign Keys

Use tenant-aware constraints where practical:

- `menu_items(cafe_id, category_id)` references `menu_categories(cafe_id, id)`.
- `table_sessions(cafe_id, table_id)` references `tables(cafe_id, id)`.
- `orders(cafe_id, session_id)` references `table_sessions(cafe_id, id)` where feasible.
- `order_items(cafe_id, order_id)` references `orders(cafe_id, id)` where feasible.

Where composite foreign keys become too invasive for the first migration, document the exception
and cover it with repository tests before moving on.

## Migration Strategy

1. Create `cafes`, `cafe_settings`, and `cafe_memberships`.
2. Provision an explicit cafe for existing development data.
3. Add nullable `cafe_id` columns to business tables.
4. Backfill existing rows to the explicitly selected migration cafe.
5. Add indexes for tenant-scoped reads.
6. Add `not null` constraints after backfill.
7. Convert unique indexes from global to tenant-local.
8. Add tenant-aware foreign keys.
9. Update seeds and config sync to target a cafe.
10. Regenerate or update database TypeScript types.

## Service Changes

- Add tenant row types and mappers under an appropriate domain, for example
  `service/src/domains/tenancy`.
- Add migration helpers only if they reduce repeated SQL risk.
- Keep routes thin. Do not add tenant business logic directly to route files.
- Update config sync so tables/menu data are seeded for a selected cafe.

## Test Strategy

- Add migration/reset tests for explicit cafe ownership.
- Add repository tests proving tenant-local uniqueness.
- Add tests for duplicate table IDs across two cafes.
- Add tests for duplicate tab phone numbers across two cafes.
- Add tests proving cross-cafe foreign-key relationships fail.

## Medium-Reasoning Milestones

### Milestone 01A: Create Tenant Foundation Tables

Goal:

- Add `cafes`, `cafe_settings`, and `cafe_memberships`.

Stop when:

- Fresh migrations create the tables.
- One cafe can be provisioned.
- Existing admin users can be linked to that cafe through a membership.

Verify:

- Run migration status/reset checks and a small seed/assertion test.

### Milestone 01B: Add Nullable `cafe_id` Columns

Goal:

- Add `cafe_id` to business tables without changing application behavior yet.

Stop when:

- All target tables have nullable `cafe_id`.
- Existing data is untouched except for schema shape.

Verify:

- Run migrations against a local database.

### Milestone 01C: Backfill Cafe Ownership

Goal:

- Attach all existing business rows to the selected migration cafe.

Stop when:

- Every business row has an explicit `cafe_id`.
- Backfill scripts are idempotent.

Verify:

- Add a query/test that counts rows with `cafe_id is null` and expects zero.

### Milestone 01D: Add Non-Null Constraints and Indexes

Goal:

- Make `cafe_id` required and performant.

Stop when:

- Business tables have non-null `cafe_id`.
- High-use reads have tenant-first indexes.

Verify:

- Run migrations from scratch and against a seeded database.

### Milestone 01E: Convert Global Uniqueness to Tenant-Local Uniqueness

Goal:

- Allow different cafes to reuse natural business identifiers.

Stop when:

- Table IDs, menu IDs, and tab phone uniqueness are tenant-local where required.

Verify:

- Tests prove Cafe A and Cafe B can both have table `1` and the same tab phone number.

### Milestone 01F: Add Tenant-Aware Foreign Keys Where Practical

Goal:

- Make cross-cafe relationships hard to create accidentally.

Stop when:

- The most important parent-child relationships validate cafe ownership.
- Any deferred composite foreign keys are documented with tests.

Verify:

- Tests prove cross-cafe child rows fail or are rejected by repository logic.

### Milestone 01G: Update Seeds and Config Sync

Goal:

- Make development/demo data cafe-aware.

Stop when:

- Menu/table config sync targets a cafe.
- Existing local development flow still creates usable data for an explicit cafe.

Verify:

- Run config validation/sync and smoke an explicit cafe data path.

## Success Criteria

- A fresh database setup provisions a cafe and valid settings.
- Existing development seed data is attached to explicitly provisioned cafes.
- Every business table has a non-null `cafe_id`.
- Tenant-local unique indexes replace unsafe global business uniqueness.
- Two cafes can both have table `1` without data collision.
- Two cafes can both have a tab customer with the same phone number.
- Existing single-cafe flows still work with explicit cafe context.
- `npm run typecheck`, `npm run lint`, and relevant database tests pass after code changes.

## Risks

- Composite foreign keys can make the migration larger than expected.
- Changing table ID uniqueness touches guest routes, live events, admin routes, and tests.
- Leaving old global unique indexes in place can make onboarding real cafes painful.
- Backfilling child tables without validating parent ownership can hide cross-cafe data bugs.

## Out of Scope

- Full role-based authorization.
- Owner-facing settings UI.
- Subscription billing.
- Support console.
- Native app work.
