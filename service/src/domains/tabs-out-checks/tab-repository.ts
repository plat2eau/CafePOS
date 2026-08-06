import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import {
  createTabSummary,
  fetchTabTotals,
  mutationError,
  normalizeAccount,
  normalizePayment,
  toIso
} from './helpers.js'
import type { MutationResult, TabAccountRow, TabChargeRow, TabPaymentRow } from './types.js'

export async function getTabs(pool: pg.Pool, context: CafeRequestContext) {
  const [accounts, charges, payments] = await Promise.all([
    pool.query<TabAccountRow>(
      `
        select id, name, phone, is_active, created_at, updated_at
        from public.tab_accounts
        where cafe_id = $1
          and is_active = true
        order by name asc
      `,
      [context.cafeId]
    ),
    pool.query<TabChargeRow>(
      `
        select id, tab_account_id, source_type, table_session_id, out_check_id, amount_cents, order_count, created_at
        from public.tab_charges
        where cafe_id = $1
      `,
      [context.cafeId]
    ),
    pool.query<TabPaymentRow>(
      `
        select id, tab_account_id, amount_cents, created_at
        from public.tab_payments
        where cafe_id = $1
      `,
      [context.cafeId]
    )
  ])

  return {
    generatedAt: new Date().toISOString(),
    tabs: accounts.rows.map((account) =>
      createTabSummary(
        account,
        charges.rows.filter((charge) => charge.tab_account_id === account.id),
        payments.rows.filter((payment) => payment.tab_account_id === account.id)
      )
    )
  }
}

export async function getTabDetail(
  pool: pg.Pool,
  context: CafeRequestContext,
  tabId: string
) {
  const account = await pool.query<TabAccountRow>(
    `
      select id, name, phone, is_active, created_at, updated_at
      from public.tab_accounts
      where cafe_id = $1
        and id = $2
    `,
    [context.cafeId, tabId]
  )

  if (!account.rows[0]) {
    return null
  }

  const [charges, payments] = await Promise.all([
    pool.query<TabChargeRow>(
      `
        select id, tab_account_id, source_type, table_session_id, out_check_id, amount_cents, order_count, created_at
        from public.tab_charges
        where cafe_id = $1
          and tab_account_id = $2
        order by created_at desc
      `,
      [context.cafeId, tabId]
    ),
    pool.query<TabPaymentRow>(
      `
        select id, tab_account_id, amount_cents, created_at
        from public.tab_payments
        where cafe_id = $1
          and tab_account_id = $2
        order by created_at desc
      `,
      [context.cafeId, tabId]
    )
  ])

  return {
    generatedAt: new Date().toISOString(),
    tab: createTabSummary(account.rows[0], charges.rows, payments.rows),
    charges: charges.rows.map((charge) => ({
      ...charge,
      created_at: toIso(charge.created_at),
      source_label:
        charge.source_type === 'table_session'
          ? `Table session ${charge.table_session_id?.slice(0, 8) ?? ''}`
          : `Out check ${charge.out_check_id?.slice(0, 8) ?? ''}`
    })),
    payments: payments.rows.map(normalizePayment)
  }
}

export async function createTab(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { name: string; phone: string }
): Promise<MutationResult> {
  try {
    const tab = await pool.query<TabAccountRow>(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, $2, $3)
        returning id, name, phone, is_active, created_at, updated_at
      `,
      [context.cafeId, input.name.trim(), input.phone]
    )

    return {
      ok: true,
      tab: normalizeAccount(tab.rows[0])
    }
  } catch (error: any) {
    if (error?.code === '23505') {
      return mutationError('A tab account already exists for that phone number.', 409, 'tab_phone_duplicate')
    }

    throw error
  }
}

export async function addTabPayment(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { amountCents: number; tabId: string }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const account = await client.query<TabAccountRow>(
      `
        select id, name, phone, is_active, created_at, updated_at
        from public.tab_accounts
        where cafe_id = $1
          and id = $2
        for update
      `,
      [context.cafeId, input.tabId]
    )

    if (!account.rows[0]) {
      await client.query('rollback')
      return mutationError('Tab account not found.', 404, 'tab_not_found')
    }

    if (!account.rows[0].is_active) {
      await client.query('rollback')
      return mutationError('That tab account is inactive.', 400, 'tab_inactive')
    }

    const totals = await fetchTabTotals(client, {
      cafeId: context.cafeId,
      tabId: input.tabId
    })
    const dueCents = Math.max(0, totals.charge_cents - totals.payment_cents)

    if (input.amountCents > dueCents) {
      await client.query('rollback')
      return mutationError(
        'Payment cannot be more than the remaining tab due.',
        400,
        'tab_payment_overpayment'
      )
    }

    const payment = await client.query<TabPaymentRow>(
      `
        insert into public.tab_payments (cafe_id, tab_account_id, amount_cents)
        values ($1, $2, $3)
        returning id, tab_account_id, amount_cents, created_at
      `,
      [context.cafeId, input.tabId, input.amountCents]
    )

    await client.query('commit')
    return {
      ok: true,
      payment: normalizePayment(payment.rows[0])
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
