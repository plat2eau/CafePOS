import type pg from 'pg'
import type {
  CafeAccountResponse,
  CafeSettings,
  CafeSettingsResponse,
  UpdateCafeSettingsRequest
} from '@cafepos/backend-contract'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { getCafeFeatureEntitlements } from '../entitlements/features.js'
import { getCafeAccountUsageMetrics } from '../entitlements/resource-usage.js'
import { getCafeOnboardingChecklist } from '../onboarding/checklist.js'
import { currentCafeSubscriptionJoinSql } from '../subscriptions/current-subscription.js'
import { getTrialState } from '../subscriptions/trials.js'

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
  cafe_status: CafeSettings['status']
  current_period_ends_at: Date | string | null
  current_period_starts_at: Date | string | null
  plan_code: string | null
  plan_name: string | null
  started_at: Date | string | null
  subscription_status: 'trialing' | 'active' | 'past_due' | 'disabled' | null
  trial_ends_at: Date | string | null
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toNullableIso(value: Date | string | null) {
  return value ? toIso(value) : null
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
  const [result, usage, features, onboarding] = await Promise.all([
    pool.query<CafeAccountRow>(
      `
        select
          cafes.status as cafe_status,
          subscriptions.current_period_ends_at,
          subscriptions.current_period_starts_at,
          subscriptions.plan_code,
          subscriptions.started_at,
          subscriptions.status as subscription_status,
          subscriptions.trial_ends_at,
          plans.name as plan_name
        from public.cafes
        ${currentCafeSubscriptionJoinSql}
        left join public.plans
          on plans.code = subscriptions.plan_code
        where cafes.id = $1
        limit 1
      `,
      [context.cafeId]
    ),
    getCafeAccountUsageMetrics(pool, context),
    getCafeFeatureEntitlements(pool, context.cafeId),
    getCafeOnboardingChecklist(pool, context.cafeId)
  ])
  const row = result.rows[0]

  if (!row) {
    throw new Error(`Cafe account missing for cafe ${context.cafeId}`)
  }

  const trialEndsAt = toNullableIso(row.trial_ends_at)

  return {
    ok: true,
    account: {
      cafeId: context.cafeId,
      cafeStatus: row.cafe_status,
      currentPeriodEndsAt: toNullableIso(row.current_period_ends_at),
      currentPeriodStartsAt: toNullableIso(row.current_period_starts_at),
      features,
      onboarding,
      planCode: row.plan_code,
      planName: row.plan_name,
      subscriptionStartedAt: toNullableIso(row.started_at),
      subscriptionStatus: row.subscription_status,
      trialEndsAt,
      trialState: getTrialState({
        planCode: row.plan_code,
        status: row.subscription_status,
        trialEndsAt
      }),
      usage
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
