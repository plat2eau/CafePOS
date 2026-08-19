import type pg from 'pg'

export type TrialState = 'active' | 'converted' | 'expired' | 'expiring' | 'none'

type TrialStateInput = {
  planCode: string | null
  status: 'active' | 'disabled' | 'past_due' | 'trialing' | null
  trialEndsAt: Date | string | null
}

type ExpiredTrialRow = {
  cafe_id: string
  cafe_slug: string
  plan_code: string
  trial_ends_at: Date | string
}

export const defaultTrialDays = 14
export const trialExpiringWarningDays = 3

const dayMs = 24 * 60 * 60 * 1000

function toDate(value: Date | string | null): Date | null {
  if (!value) return null

  const date = value instanceof Date ? value : new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

export function toIso(value: Date | string | null): string | null {
  return toDate(value)?.toISOString() ?? null
}

export function getTrialEndsAt(days = defaultTrialDays, now = new Date()): string {
  return new Date(now.getTime() + days * dayMs).toISOString()
}

export function getTrialPeriodStartsAt(
  trialEndsAt: Date | string | null,
  proposedStart: Date | string = new Date(),
  days = defaultTrialDays
): string {
  const endsAt = toDate(trialEndsAt)
  const startsAt = toDate(proposedStart) ?? new Date()

  if (!endsAt || startsAt.getTime() < endsAt.getTime()) {
    return startsAt.toISOString()
  }

  return new Date(endsAt.getTime() - days * dayMs).toISOString()
}

export function getTrialState(input: TrialStateInput, now = new Date()): TrialState {
  const trialEndsAt = toDate(input.trialEndsAt)

  if (!trialEndsAt) return 'none'

  if (input.status === 'active' && input.planCode && !input.planCode.startsWith('trial_')) {
    return 'converted'
  }

  if (trialEndsAt.getTime() <= now.getTime()) return 'expired'

  if (input.status !== 'trialing') return 'none'

  return trialEndsAt.getTime() - now.getTime() <= trialExpiringWarningDays * dayMs
    ? 'expiring'
    : 'active'
}

export async function expireDueTrials(pool: pg.Pool, now = new Date()) {
  const result = await pool.query<ExpiredTrialRow>(
    `
      with expired as (
        update public.cafe_subscriptions
        set status = 'past_due',
            past_due_since = coalesce(trial_ends_at, $1::timestamptz),
            current_period_ends_at = coalesce(
              current_period_ends_at,
              trial_ends_at,
              $1::timestamptz
            ),
            updated_at = now()
        where status = 'trialing'
          and trial_ends_at is not null
          and trial_ends_at <= $1::timestamptz
        returning cafe_id, plan_code, trial_ends_at
      )
      update public.cafes
      set status = 'past_due',
          updated_at = now()
      from expired
      where cafes.id = expired.cafe_id
      returning
        expired.cafe_id,
        cafes.slug as cafe_slug,
        expired.plan_code,
        expired.trial_ends_at
    `,
    [now.toISOString()]
  )

  return {
    expired: result.rows.map((row) => ({
      cafeId: row.cafe_id,
      cafeSlug: row.cafe_slug,
      planCode: row.plan_code,
      trialEndsAt: toIso(row.trial_ends_at)
    })),
    ok: true as const
  }
}
