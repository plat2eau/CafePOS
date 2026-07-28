import type pg from 'pg'
import type {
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
  receipt_header: string | null
  receipt_footer: string | null
  upi_id: string | null
  tax_registration_label: string | null
  tax_registration_number: string | null
  currency_code: string
  timezone: string
  updated_at: Date | string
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
    receiptHeader: row.receipt_header,
    receiptFooter: row.receipt_footer,
    upiId: row.upi_id,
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
        settings.receipt_header,
        settings.receipt_footer,
        settings.upi_id,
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
          receipt_header,
          receipt_footer,
          upi_id,
          tax_registration_label,
          tax_registration_number,
          currency_code,
          timezone,
          updated_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())
        on conflict (cafe_id) do update set
          display_name = excluded.display_name,
          address = excluded.address,
          phone = excluded.phone,
          receipt_header = excluded.receipt_header,
          receipt_footer = excluded.receipt_footer,
          upi_id = excluded.upi_id,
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
        toNullable(input.receiptHeader),
        toNullable(input.receiptFooter),
        toNullable(input.upiId),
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
