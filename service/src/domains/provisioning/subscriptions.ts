import type { CafeStatus } from '@cafepos/backend-contract'
import type pg from 'pg'

import { getTrialEndsAt, getTrialPeriodStartsAt, toIso } from '../subscriptions/trials.js'

type CurrentSubscriptionRow = {
  current_period_ends_at: Date | string | null
  current_period_starts_at: Date | string | null
  plan_code: string
  status: Exclude<CafeStatus, 'setup'>
  trial_ends_at: Date | string | null
}

type ProvisionedSubscriptionInput = {
  cafeId: string
  notes: string | null
  planCode: string
  status: Exclude<CafeStatus, 'setup'>
  trialEndsAt: string | null
}

function currentMatches(
  current: CurrentSubscriptionRow | null,
  input: ProvisionedSubscriptionInput,
  dates: {
    currentPeriodEndsAt: string | null
    currentPeriodStartsAt: string
    trialEndsAt: string | null
  }
) {
  if (!current) return false

  return (
    current.plan_code === input.planCode &&
    current.status === input.status &&
    toIso(current.trial_ends_at) === dates.trialEndsAt &&
    toIso(current.current_period_starts_at) === dates.currentPeriodStartsAt &&
    toIso(current.current_period_ends_at) === dates.currentPeriodEndsAt
  )
}

function resolveSubscriptionDates(
  current: CurrentSubscriptionRow | null,
  input: ProvisionedSubscriptionInput,
  now = new Date()
) {
  const trialEndsAt =
    input.status === 'trialing'
      ? input.trialEndsAt ?? getTrialEndsAt(undefined, now)
      : input.trialEndsAt
  const planChanged = current?.plan_code !== input.planCode
  const statusChanged = current?.status !== input.status
  let currentPeriodStartsAt = toIso(current?.current_period_starts_at ?? null) ?? now.toISOString()
  let currentPeriodEndsAt = toIso(current?.current_period_ends_at ?? null)

  if (!current || planChanged || statusChanged) {
    currentPeriodStartsAt = now.toISOString()
    currentPeriodEndsAt = null
  }

  if (input.status === 'trialing') {
    currentPeriodStartsAt = getTrialPeriodStartsAt(trialEndsAt, currentPeriodStartsAt)
    currentPeriodEndsAt = trialEndsAt
  }

  return {
    currentPeriodEndsAt,
    currentPeriodStartsAt,
    trialEndsAt
  }
}

export async function ensureProvisionedSubscription(
  client: pg.PoolClient,
  input: ProvisionedSubscriptionInput
): Promise<string | null> {
  const current = await client.query<CurrentSubscriptionRow>(
    `
      select
        plan_code,
        status,
        trial_ends_at,
        current_period_starts_at,
        current_period_ends_at
      from public.cafe_subscriptions
      where cafe_id = $1
      order by started_at desc, created_at desc, id desc
      limit 1
    `,
    [input.cafeId]
  )
  const currentRow = current.rows[0] ?? null
  const dates = resolveSubscriptionDates(currentRow, input)

  if (currentMatches(currentRow, input, dates)) {
    return dates.trialEndsAt
  }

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
    `,
    [
      input.cafeId,
      input.planCode,
      input.status,
      dates.trialEndsAt,
      dates.currentPeriodStartsAt,
      dates.currentPeriodEndsAt,
      input.notes
    ]
  )

  return dates.trialEndsAt
}
