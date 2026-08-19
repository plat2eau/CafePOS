import type { CafeMembershipRole, CafeStatus } from '@cafepos/backend-contract'
import type pg from 'pg'

import {
  type MenuTablesConfig,
  syncMenuTablesConfigWithClient
} from '../../config-sync/menu-tables.js'
import { hashPassword } from '../auth/passwords.js'
import { getTrialEndsAt, getTrialPeriodStartsAt } from '../subscriptions/trials.js'

export type ProvisionCafeInput = {
  cafe: {
    id: string | null
    name: string
    slug: string
    status: Exclude<CafeStatus, 'setup'>
  }
  owner: {
    displayName: string | null
    email: string
    password: string | null
  }
  settings: {
    address: string | null
    phone: string | null
    receiptFooter: string | null
    receiptHeader: string | null
    timezone: string
    upiId: string | null
  }
  subscription: {
    notes: string | null
    planCode: string
    trialEndsAt: string | null
  }
}

export type ProvisionCafeSummary = {
  cafeId: string
  cafeSlug: string
  ownerEmail: string
  ownerUserId: string
  planCode: string
  status: Exclude<CafeStatus, 'setup'>
  trialEndsAt: string | null
  menuItemsUpserted: number
  menuCategoriesUpserted: number
  tablesUpserted: number
}

type UserRow = {
  id: string
  email: string
}

type CafeRow = {
  id: string
  slug: string
  status: Exclude<CafeStatus, 'setup'>
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

async function findOwnerUser(client: pg.PoolClient, email: string): Promise<UserRow | null> {
  const result = await client.query<UserRow>(
    `
      select id, email
      from public.admin_users
      where email = $1
      limit 1
    `,
    [email]
  )

  return result.rows[0] ?? null
}

async function createOwnerUser(
  client: pg.PoolClient,
  input: {
    displayName: string | null
    email: string
    password: string
  }
): Promise<UserRow> {
  const { hash, salt } = await hashPassword(input.password)
  const result = await client.query<UserRow>(
    `
      insert into public.admin_users (
        email,
        password_hash,
        password_salt,
        display_name
      )
      values ($1, $2, $3, $4)
      returning id, email
    `,
    [input.email, hash, salt, input.displayName]
  )

  return result.rows[0]
}

async function resolveOwnerUser(
  client: pg.PoolClient,
  input: ProvisionCafeInput['owner']
): Promise<UserRow> {
  const email = normalizeEmail(input.email)
  const existing = await findOwnerUser(client, email)

  if (existing) {
    await client.query(
      `
        update public.admin_users
        set display_name = coalesce($2, display_name),
            is_active = true,
            updated_at = now()
        where id = $1
      `,
      [existing.id, input.displayName]
    )
    return existing
  }

  if (!input.password) {
    throw new Error('PROVISION_OWNER_PASSWORD is required when creating a new owner account.')
  }

  return createOwnerUser(client, {
    displayName: input.displayName,
    email,
    password: input.password
  })
}

async function upsertCafe(
  client: pg.PoolClient,
  input: ProvisionCafeInput['cafe']
): Promise<CafeRow> {
  if (input.id) {
    const result = await client.query<CafeRow>(
      `
        insert into public.cafes (id, slug, name, status)
        values ($1, $2, $3, $4)
        on conflict (id) do update
        set slug = excluded.slug,
            name = excluded.name,
            status = excluded.status,
            updated_at = now()
        returning id, slug, status
      `,
      [input.id, input.slug, input.name, input.status]
    )

    return result.rows[0]
  }

  const result = await client.query<CafeRow>(
    `
      insert into public.cafes (slug, name, status)
      values ($1, $2, $3)
      on conflict (slug) do update
      set name = excluded.name,
          status = excluded.status,
          updated_at = now()
      returning id, slug, status
    `,
    [input.slug, input.name, input.status]
  )

  return result.rows[0]
}

async function upsertSettings(
  client: pg.PoolClient,
  cafe: { id: string; name: string },
  settings: ProvisionCafeInput['settings']
): Promise<void> {
  await client.query(
    `
      insert into public.cafe_settings (
        cafe_id,
        display_name,
        address,
        phone,
        receipt_header,
        receipt_footer,
        upi_id,
        timezone
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8)
      on conflict (cafe_id) do update
      set display_name = excluded.display_name,
          address = excluded.address,
          phone = excluded.phone,
          receipt_header = excluded.receipt_header,
          receipt_footer = excluded.receipt_footer,
          upi_id = excluded.upi_id,
          timezone = excluded.timezone,
          updated_at = now()
    `,
    [
      cafe.id,
      cafe.name,
      settings.address,
      settings.phone,
      settings.receiptHeader,
      settings.receiptFooter,
      settings.upiId,
      settings.timezone
    ]
  )
}

async function upsertOwnerMembership(
  client: pg.PoolClient,
  input: {
    cafeId: string
    role: CafeMembershipRole
    userId: string
  }
): Promise<void> {
  await client.query(
    `
      insert into public.cafe_memberships (cafe_id, user_id, role, status)
      values ($1, $2, $3, 'active')
      on conflict (cafe_id, user_id) do update
      set role = excluded.role,
          status = 'active',
          updated_at = now()
    `,
    [input.cafeId, input.userId, input.role]
  )
}

async function upsertSubscription(
  client: pg.PoolClient,
  input: {
    cafeId: string
    notes: string | null
    planCode: string
    status: Exclude<CafeStatus, 'setup'>
    trialEndsAt: string | null
  }
): Promise<string | null> {
  const trialEndsAt =
    input.status === 'trialing' ? input.trialEndsAt ?? getTrialEndsAt() : input.trialEndsAt
  const currentPeriodStartsAt =
    input.status === 'trialing'
      ? getTrialPeriodStartsAt(trialEndsAt)
      : new Date().toISOString()
  const currentPeriodEndsAt = input.status === 'trialing' ? trialEndsAt : null

  await client.query(
    `
      insert into public.cafe_subscriptions (
        cafe_id,
        plan_code,
        status,
        trial_ends_at,
        current_period_starts_at,
        current_period_ends_at,
        past_due_since,
        disabled_at,
        notes
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        case when $3 = 'past_due' then now() else null end,
        case when $3 = 'disabled' then now() else null end,
        $7
      )
      on conflict (cafe_id) do update
      set plan_code = excluded.plan_code,
          status = excluded.status,
          trial_ends_at = excluded.trial_ends_at,
          current_period_starts_at = excluded.current_period_starts_at,
          current_period_ends_at = excluded.current_period_ends_at,
          past_due_since = excluded.past_due_since,
          disabled_at = excluded.disabled_at,
          notes = excluded.notes,
          updated_at = now()
    `,
    [
      input.cafeId,
      input.planCode,
      input.status,
      trialEndsAt,
      currentPeriodStartsAt,
      currentPeriodEndsAt,
      input.notes
    ]
  )

  return trialEndsAt
}

async function ensureEntitlements(client: pg.PoolClient, cafeId: string): Promise<void> {
  await client.query(
    `
      insert into public.cafe_entitlements (cafe_id, notes)
      values ($1, 'Uses plan defaults unless support adds overrides.')
      on conflict (cafe_id) do nothing
    `,
    [cafeId]
  )
}

export async function provisionCafe(
  pool: pg.Pool,
  config: MenuTablesConfig,
  input: ProvisionCafeInput
): Promise<ProvisionCafeSummary> {
  const client = await pool.connect()

  try {
    await client.query('begin')

    const owner = await resolveOwnerUser(client, input.owner)
    const cafe = await upsertCafe(client, input.cafe)
    await upsertOwnerMembership(client, {
      cafeId: cafe.id,
      role: 'owner',
      userId: owner.id
    })
    await upsertSettings(client, { id: cafe.id, name: input.cafe.name }, input.settings)
    const trialEndsAt = await upsertSubscription(client, {
      cafeId: cafe.id,
      notes: input.subscription.notes,
      planCode: input.subscription.planCode,
      status: input.cafe.status,
      trialEndsAt: input.subscription.trialEndsAt
    })
    await ensureEntitlements(client, cafe.id)
    const syncSummary = await syncMenuTablesConfigWithClient(client, config, {
      cafeId: cafe.id
    })

    await client.query('commit')

    return {
      cafeId: cafe.id,
      cafeSlug: cafe.slug,
      ownerEmail: owner.email,
      ownerUserId: owner.id,
      planCode: input.subscription.planCode,
      status: cafe.status,
      trialEndsAt,
      menuCategoriesUpserted: syncSummary.categoriesUpserted,
      menuItemsUpserted: syncSummary.itemsUpserted,
      tablesUpserted: syncSummary.tablesUpserted
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
