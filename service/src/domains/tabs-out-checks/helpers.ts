import type pg from 'pg'

import type { MutationResult, TabAccountRow, TabChargeRow, TabPaymentRow } from './types.js'

export function mutationError(message: string, status: number, code: string): MutationResult {
  return {
    ok: false,
    status,
    code,
    message
  }
}

function logDbTiming(_traceId: string | undefined, _label: string, _startedAt: number) {
  return undefined
}

export async function timedQuery<T>(
  traceId: string | undefined,
  label: string,
  query: Promise<T>
): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
}

export function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value
}

export function normalizeAccount(account: TabAccountRow) {
  return {
    ...account,
    created_at: toIso(account.created_at),
    updated_at: toIso(account.updated_at)
  }
}

export function normalizePayment(payment: TabPaymentRow) {
  return {
    ...payment,
    created_at: toIso(payment.created_at)
  }
}

export function createTabSummary(
  account: TabAccountRow,
  charges: TabChargeRow[],
  payments: TabPaymentRow[]
) {
  const chargeCents = charges.reduce((sum, charge) => sum + charge.amount_cents, 0)
  const paymentCents = payments.reduce((sum, payment) => sum + payment.amount_cents, 0)
  const lastPayment = [...payments].sort(
    (left, right) => right.created_at.getTime() - left.created_at.getTime()
  )[0]

  return {
    ...normalizeAccount(account),
    charge_cents: chargeCents,
    payment_cents: paymentCents,
    due_cents: Math.max(0, chargeCents - paymentCents),
    total_orders: charges.reduce((sum, charge) => sum + charge.order_count, 0),
    last_payment_cents: lastPayment?.amount_cents ?? null,
    last_payment_at: lastPayment ? toIso(lastPayment.created_at) : null
  }
}

export async function fetchTabTotals(
  client: pg.Pool | pg.PoolClient,
  input: { cafeId: string; tabId: string }
) {
  const totals = await client.query<{ charge_cents: number; payment_cents: number }>(
    `
      select
        coalesce((select sum(amount_cents) from public.tab_charges where cafe_id = $1 and tab_account_id = $2), 0)::integer as charge_cents,
        coalesce((select sum(amount_cents) from public.tab_payments where cafe_id = $1 and tab_account_id = $2), 0)::integer as payment_cents
    `,
    [input.cafeId, input.tabId]
  )

  return totals.rows[0]
}
