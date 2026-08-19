import type pg from 'pg'

import { toIso } from '../subscriptions/trials.js'

export type SupportCustomerSuccess = {
  customerNotes: string | null
  hardwareSetupStatus: 'not_started' | 'planned' | 'ready' | 'blocked'
  internalOwner: string | null
  lastContactedAt: string | null
  onboardingStatus: 'not_started' | 'in_progress' | 'ready' | 'blocked'
  renewalRisk: boolean
}

export type UpdateSupportCustomerSuccessInput = Partial<SupportCustomerSuccess>

type SupportCustomerSuccessRow = {
  customer_notes: string | null
  hardware_setup_status: SupportCustomerSuccess['hardwareSetupStatus']
  internal_owner: string | null
  last_contacted_at: Date | string | null
  onboarding_status: SupportCustomerSuccess['onboardingStatus']
  renewal_risk: boolean
}

const defaultCustomerSuccess: SupportCustomerSuccess = {
  customerNotes: null,
  hardwareSetupStatus: 'not_started',
  internalOwner: null,
  lastContactedAt: null,
  onboardingStatus: 'not_started',
  renewalRisk: false
}

function hasOwn(input: object, key: keyof SupportCustomerSuccess) {
  return Object.prototype.hasOwnProperty.call(input, key)
}

function toNullable(value: string | null | undefined) {
  const trimmed = value?.trim() ?? ''

  return trimmed.length > 0 ? trimmed : null
}

function mapCustomerSuccess(row: SupportCustomerSuccessRow | null): SupportCustomerSuccess {
  if (!row) return defaultCustomerSuccess

  return {
    customerNotes: row.customer_notes,
    hardwareSetupStatus: row.hardware_setup_status,
    internalOwner: row.internal_owner,
    lastContactedAt: toIso(row.last_contacted_at),
    onboardingStatus: row.onboarding_status,
    renewalRisk: row.renewal_risk
  }
}

async function selectCustomerSuccess(client: pg.Pool | pg.PoolClient, cafeId: string) {
  return client.query<SupportCustomerSuccessRow>(
    `
      select
        customer_notes,
        onboarding_status,
        hardware_setup_status,
        last_contacted_at,
        renewal_risk,
        internal_owner
      from public.support_customer_success
      where cafe_id = $1
      limit 1
    `,
    [cafeId]
  )
}

export async function getSupportCustomerSuccess(pool: pg.Pool, cafeId: string) {
  const result = await selectCustomerSuccess(pool, cafeId)

  return mapCustomerSuccess(result.rows[0] ?? null)
}

export async function updateSupportCustomerSuccess(
  pool: pg.Pool,
  cafeId: string,
  input: UpdateSupportCustomerSuccessInput
) {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const cafe = await client.query<{ id: string }>(
      'select id from public.cafes where id = $1',
      [cafeId]
    )

    if (!cafe.rows[0]) {
      await client.query('rollback')
      return null
    }

    const current = mapCustomerSuccess(
      (await selectCustomerSuccess(client, cafeId)).rows[0] ?? null
    )
    const next: SupportCustomerSuccess = {
      customerNotes: hasOwn(input, 'customerNotes')
        ? toNullable(input.customerNotes)
        : current.customerNotes,
      hardwareSetupStatus: input.hardwareSetupStatus ?? current.hardwareSetupStatus,
      internalOwner: hasOwn(input, 'internalOwner')
        ? toNullable(input.internalOwner)
        : current.internalOwner,
      lastContactedAt: hasOwn(input, 'lastContactedAt')
        ? input.lastContactedAt ?? null
        : current.lastContactedAt,
      onboardingStatus: input.onboardingStatus ?? current.onboardingStatus,
      renewalRisk: input.renewalRisk ?? current.renewalRisk
    }

    await client.query(
      `
        insert into public.support_customer_success (
          cafe_id,
          customer_notes,
          onboarding_status,
          hardware_setup_status,
          last_contacted_at,
          renewal_risk,
          internal_owner
        )
        values ($1, $2, $3, $4, $5, $6, $7)
        on conflict (cafe_id) do update
        set customer_notes = excluded.customer_notes,
            onboarding_status = excluded.onboarding_status,
            hardware_setup_status = excluded.hardware_setup_status,
            last_contacted_at = excluded.last_contacted_at,
            renewal_risk = excluded.renewal_risk,
            internal_owner = excluded.internal_owner,
            updated_at = now()
      `,
      [
        cafeId,
        next.customerNotes,
        next.onboardingStatus,
        next.hardwareSetupStatus,
        next.lastContactedAt,
        next.renewalRisk,
        next.internalOwner
      ]
    )
    await client.query('commit')

    return next
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
