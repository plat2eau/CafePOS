import type pg from 'pg'
import type {
  CafeAccountResponse,
  CafeSettings,
  CafeSettingsResponse,
  UpdateCafeSettingsRequest
} from '@cafepos/backend-contract'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'

type CafeSettingsRow = {
  cafe_id: string
  slug: string
  name: string
  status: CafeSettings['status']
  display_name: string | null
  address: string | null
  phone: string | null
  logo_url: string | null
  logo_light_url: string | null
  logo_dark_url: string | null
  light_color_scheme: CafeSettings['lightColorScheme']
  dark_color_scheme: CafeSettings['darkColorScheme']
  receipt_header: string | null
  receipt_footer: string | null
  upi_id: string | null
  tax_percentage: number | string | null
  service_charge_percentage: number | string | null
  tax_registration_label: string | null
  tax_registration_number: string | null
  currency_code: string
  timezone: string
  updated_at: Date | string
}

type CafeAccountRow = {
  active_menu_categories: number
  active_menu_items: number
  active_tables: number
  cafe_status: CafeSettings['status']
  daily_orders: number
  daily_order_soft_limit: number | null
  max_active_menu_categories: number | null
  max_active_menu_items: number | null
  max_active_tables: number | null
  max_staff_users: number | null
  plan_code: string | null
  plan_name: string | null
  staff_users: number
  subscription_status: 'trialing' | 'active' | 'past_due' | 'disabled' | null
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toNullable(value: string | null) {
  const trimmed = value?.trim() ?? ''

  return trimmed.length > 0 ? trimmed : null
}

function toSettings(row: CafeSettingsRow): CafeSettings {
  return {
    cafeId: row.cafe_id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    displayName: row.display_name,
    address: row.address,
    phone: row.phone,
    logoUrl: row.logo_url,
    logoLightUrl: row.logo_light_url,
    logoDarkUrl: row.logo_dark_url,
    lightColorScheme: row.light_color_scheme,
    darkColorScheme: row.dark_color_scheme,
    receiptHeader: row.receipt_header,
    receiptFooter: row.receipt_footer,
    upiId: row.upi_id,
    taxPercentage: row.tax_percentage === null ? null : Number(row.tax_percentage),
    serviceChargePercentage:
      row.service_charge_percentage === null ? null : Number(row.service_charge_percentage),
    taxRegistrationLabel: row.tax_registration_label,
    taxRegistrationNumber: row.tax_registration_number,
    currencyCode: row.currency_code,
    timezone: row.timezone,
    updatedAt: toIso(row.updated_at)
  }
}

async function selectCafeSettings(
  client: pg.Pool | pg.PoolClient,
  context: CafeRequestContext
): Promise<CafeSettings> {
  const result = await client.query<CafeSettingsRow>(
    `
      select
        cafes.id as cafe_id,
        cafes.slug,
        cafes.name,
        cafes.status,
        settings.display_name,
        settings.address,
        settings.phone,
        settings.logo_url,
        settings.logo_light_url,
        settings.logo_dark_url,
        settings.light_color_scheme,
        settings.dark_color_scheme,
        settings.receipt_header,
        settings.receipt_footer,
        settings.upi_id,
        settings.tax_percentage,
        settings.service_charge_percentage,
        settings.tax_registration_label,
        settings.tax_registration_number,
        settings.currency_code,
        settings.timezone,
        greatest(cafes.updated_at, settings.updated_at) as updated_at
      from public.cafes
      join public.cafe_settings as settings on settings.cafe_id = cafes.id
      where cafes.id = $1
    `,
    [context.cafeId]
  )
  const row = result.rows[0]

  if (!row) {
    throw new Error(`Cafe settings missing for cafe ${context.cafeId}`)
  }

  return toSettings(row)
}

export async function getCafeSettings(
  pool: pg.Pool,
  context: CafeRequestContext
): Promise<CafeSettingsResponse> {
  return {
    ok: true,
    settings: await selectCafeSettings(pool, context)
  }
}

export async function getCafeAccount(
  pool: pg.Pool,
  context: CafeRequestContext
): Promise<CafeAccountResponse> {
  const result = await pool.query<CafeAccountRow>(
    `
      select
        cafes.status as cafe_status,
        subscriptions.plan_code,
        subscriptions.status as subscription_status,
        plans.name as plan_name,
        coalesce(entitlements.max_staff_users, plans.max_staff_users) as max_staff_users,
        coalesce(entitlements.max_active_tables, plans.max_active_tables) as max_active_tables,
        coalesce(
          entitlements.max_active_menu_categories,
          plans.max_active_menu_categories
        ) as max_active_menu_categories,
        coalesce(entitlements.max_active_menu_items, plans.max_active_menu_items) as max_active_menu_items,
        coalesce(entitlements.daily_order_soft_limit, plans.daily_order_soft_limit) as daily_order_soft_limit,
        coalesce(usage.staff_users, 0)::int as staff_users,
        coalesce(usage.active_tables, 0)::int as active_tables,
        coalesce(usage.active_menu_categories, 0)::int as active_menu_categories,
        coalesce(usage.active_menu_items, 0)::int as active_menu_items,
        coalesce(usage.daily_orders, 0)::int as daily_orders
      from public.cafes
      left join public.cafe_subscriptions as subscriptions
        on subscriptions.cafe_id = cafes.id
      left join public.plans
        on plans.code = subscriptions.plan_code
      left join public.cafe_entitlements as entitlements
        on entitlements.cafe_id = cafes.id
      left join lateral (
        select
          (
            select count(*)::int
            from public.cafe_memberships
            where cafe_id = cafes.id
              and role <> 'owner'
              and status in ('invited', 'active')
          ) as staff_users,
          (
            select count(*)::int
            from public.tables
            where cafe_id = cafes.id
              and is_active = true
          ) as active_tables,
          (
            select count(*)::int
            from public.menu_categories
            where cafe_id = cafes.id
              and is_active = true
          ) as active_menu_categories,
          (
            select count(*)::int
            from public.menu_items
            where cafe_id = cafes.id
              and is_available = true
          ) as active_menu_items,
          (
            -- TODO(subscription-main-plan): replace this legacy order-row counter with
            -- billing-period service-session usage from table_sessions plus out_checks.
            select count(*)::int
            from public.orders
            where cafe_id = cafes.id
              and created_at >= date_trunc('day', now())
              and created_at < date_trunc('day', now()) + interval '1 day'
          ) as daily_orders
      ) as usage on true
      where cafes.id = $1
      limit 1
    `,
    [context.cafeId]
  )
  const row = result.rows[0]

  if (!row) {
    throw new Error(`Cafe account missing for cafe ${context.cafeId}`)
  }

  return {
    ok: true,
    account: {
      cafeId: context.cafeId,
      cafeStatus: row.cafe_status,
      planCode: row.plan_code,
      planName: row.plan_name,
      subscriptionStatus: row.subscription_status,
      usage: [
        { key: 'staff', label: 'Staff users', used: row.staff_users, limit: row.max_staff_users },
        { key: 'tables', label: 'Active tables', used: row.active_tables, limit: row.max_active_tables },
        {
          key: 'categories',
          label: 'Active categories',
          used: row.active_menu_categories,
          limit: row.max_active_menu_categories
        },
        { key: 'items', label: 'Available items', used: row.active_menu_items, limit: row.max_active_menu_items },
        { key: 'orders', label: 'Orders today', used: row.daily_orders, limit: row.daily_order_soft_limit }
      ]
    }
  }
}

export async function updateCafeSettings(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: UpdateCafeSettingsRequest
): Promise<CafeSettingsResponse> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    await client.query(
      `
        update public.cafes
        set name = $2,
            updated_at = now()
        where id = $1
      `,
      [context.cafeId, input.name]
    )
    await client.query(
      `
        insert into public.cafe_settings (
          cafe_id,
          display_name,
          address,
          phone,
          logo_url,
          logo_light_url,
          logo_dark_url,
          light_color_scheme,
          dark_color_scheme,
          receipt_header,
          receipt_footer,
          upi_id,
          tax_percentage,
          service_charge_percentage,
          tax_registration_label,
          tax_registration_number,
          currency_code,
          timezone,
          updated_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, now())
        on conflict (cafe_id) do update set
          display_name = excluded.display_name,
          address = excluded.address,
          phone = excluded.phone,
          logo_url = excluded.logo_url,
          logo_light_url = excluded.logo_light_url,
          logo_dark_url = excluded.logo_dark_url,
          light_color_scheme = excluded.light_color_scheme,
          dark_color_scheme = excluded.dark_color_scheme,
          receipt_header = excluded.receipt_header,
          receipt_footer = excluded.receipt_footer,
          upi_id = excluded.upi_id,
          tax_percentage = excluded.tax_percentage,
          service_charge_percentage = excluded.service_charge_percentage,
          tax_registration_label = excluded.tax_registration_label,
          tax_registration_number = excluded.tax_registration_number,
          currency_code = excluded.currency_code,
          timezone = excluded.timezone,
          updated_at = now()
      `,
      [
        context.cafeId,
        toNullable(input.displayName),
        toNullable(input.address),
        toNullable(input.phone),
        toNullable(input.logoUrl),
        toNullable(input.logoLightUrl),
        toNullable(input.logoDarkUrl),
        input.lightColorScheme,
        input.darkColorScheme,
        toNullable(input.receiptHeader),
        toNullable(input.receiptFooter),
        toNullable(input.upiId),
        input.taxPercentage,
        input.serviceChargePercentage,
        toNullable(input.taxRegistrationLabel),
        toNullable(input.taxRegistrationNumber),
        input.currencyCode,
        input.timezone
      ]
    )
    const settings = await selectCafeSettings(client, context)

    await client.query('commit')

    return {
      ok: true,
      settings
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
