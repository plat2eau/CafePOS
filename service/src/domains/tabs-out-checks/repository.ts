import type pg from 'pg'

type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

type TabAccountRow = {
  id: string
  name: string
  phone: string
  is_active: boolean
  created_at: Date
  updated_at: Date
}

type TabChargeRow = {
  id: string
  tab_account_id: string
  source_type: 'table_session' | 'out_check'
  table_session_id: string | null
  out_check_id: string | null
  amount_cents: number
  order_count: number
  created_at: Date
}

type TabPaymentRow = {
  id: string
  tab_account_id: string
  amount_cents: number
  created_at: Date
}

function mutationError(message: string, status: number, code: string): MutationResult {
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

async function timedQuery<T>(
  traceId: string | undefined,
  label: string,
  query: Promise<T>
): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value
}

function normalizeAccount(account: TabAccountRow) {
  return {
    ...account,
    created_at: toIso(account.created_at),
    updated_at: toIso(account.updated_at)
  }
}

function normalizePayment(payment: TabPaymentRow) {
  return {
    ...payment,
    created_at: toIso(payment.created_at)
  }
}

function createTabSummary(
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

async function fetchTabTotals(client: pg.Pool | pg.PoolClient, tabId: string) {
  const totals = await client.query<{ charge_cents: number; payment_cents: number }>(
    `
      select
        coalesce((select sum(amount_cents) from public.tab_charges where tab_account_id = $1), 0)::integer as charge_cents,
        coalesce((select sum(amount_cents) from public.tab_payments where tab_account_id = $1), 0)::integer as payment_cents
    `,
    [tabId]
  )

  return totals.rows[0]
}

async function fetchOrdersWithItems(pool: pg.Pool, outCheckId: string) {
  const orders = await pool.query(
    `
      select
        id,
        table_id,
        out_check_id,
        created_at,
        status,
        note,
        total_cents,
        session_id,
        ordered_by_name,
        ordered_by_phone
      from public.orders
      where out_check_id = $1
      order by created_at asc
    `,
    [outCheckId]
  )
  const orderIds = orders.rows.map((order) => order.id)
  const items =
    orderIds.length > 0
      ? await pool.query(
          `
            select
              id,
              order_id,
              menu_item_id,
              item_name,
              portion,
              quantity,
              unit_price_cents,
              line_total_cents
            from public.order_items
            where order_id = any($1::uuid[])
          `,
          [orderIds]
        )
      : { rows: [] }
  const itemsByOrderId = new Map<string, unknown[]>()

  for (const item of items.rows) {
    const list = itemsByOrderId.get(item.order_id) ?? []
    list.push({
      id: item.id,
      menu_item_id: item.menu_item_id,
      item_name: item.item_name,
      portion: item.portion,
      quantity: item.quantity,
      unit_price_cents: item.unit_price_cents,
      line_total_cents: item.line_total_cents
    })
    itemsByOrderId.set(item.order_id, list)
  }

  return orders.rows.map((order) => ({
    id: order.id,
    table_id: order.table_id,
    out_check_id: order.out_check_id,
    created_at: toIso(order.created_at),
    status: order.status,
    note: order.note,
    total_cents: order.total_cents,
    session_id: order.session_id,
    guest_name: null,
    ordered_by_name: order.ordered_by_name,
    ordered_by_phone: order.ordered_by_phone ?? '',
    items: itemsByOrderId.get(order.id) ?? []
  }))
}

export async function getTabs(pool: pg.Pool) {
  const [accounts, charges, payments] = await Promise.all([
    pool.query<TabAccountRow>(
      `
        select id, name, phone, is_active, created_at, updated_at
        from public.tab_accounts
        where is_active = true
        order by name asc
      `
    ),
    pool.query<TabChargeRow>(
      `
        select id, tab_account_id, source_type, table_session_id, out_check_id, amount_cents, order_count, created_at
        from public.tab_charges
      `
    ),
    pool.query<TabPaymentRow>(
      `
        select id, tab_account_id, amount_cents, created_at
        from public.tab_payments
      `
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

export async function getTabDetail(pool: pg.Pool, tabId: string) {
  const account = await pool.query<TabAccountRow>(
    `
      select id, name, phone, is_active, created_at, updated_at
      from public.tab_accounts
      where id = $1
    `,
    [tabId]
  )

  if (!account.rows[0]) {
    return null
  }

  const [charges, payments] = await Promise.all([
    pool.query<TabChargeRow>(
      `
        select id, tab_account_id, source_type, table_session_id, out_check_id, amount_cents, order_count, created_at
        from public.tab_charges
        where tab_account_id = $1
        order by created_at desc
      `,
      [tabId]
    ),
    pool.query<TabPaymentRow>(
      `
        select id, tab_account_id, amount_cents, created_at
        from public.tab_payments
        where tab_account_id = $1
        order by created_at desc
      `,
      [tabId]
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
  input: { name: string; phone: string }
): Promise<MutationResult> {
  try {
    const tab = await pool.query<TabAccountRow>(
      `
        insert into public.tab_accounts (name, phone)
        values ($1, $2)
        returning id, name, phone, is_active, created_at, updated_at
      `,
      [input.name.trim(), input.phone]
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
  input: { amountCents: number; tabId: string }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const account = await client.query<TabAccountRow>(
      `
        select id, name, phone, is_active, created_at, updated_at
        from public.tab_accounts
        where id = $1
        for update
      `,
      [input.tabId]
    )

    if (!account.rows[0]) {
      await client.query('rollback')
      return mutationError('Tab account not found.', 404, 'tab_not_found')
    }

    if (!account.rows[0].is_active) {
      await client.query('rollback')
      return mutationError('That tab account is inactive.', 400, 'tab_inactive')
    }

    const totals = await fetchTabTotals(client, input.tabId)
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
        insert into public.tab_payments (tab_account_id, amount_cents)
        values ($1, $2)
        returning id, tab_account_id, amount_cents, created_at
      `,
      [input.tabId, input.amountCents]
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

export async function getOutCheckReceipt(
  pool: pg.Pool,
  input: { outCheckId: string }
): Promise<MutationResult> {
  const outCheck = await pool.query<{ id: string; customer_name: string }>(
    'select id, customer_name from public.out_checks where id = $1',
    [input.outCheckId]
  )

  if (!outCheck.rows[0]) {
    return mutationError('That out check could not be found.', 404, 'out_check_not_found')
  }

  const orders = await fetchOrdersWithItems(pool, input.outCheckId)

  if (orders.length === 0) {
    return mutationError(
      'Could not load the out-check orders.',
      500,
      'out_check_orders_load_failed'
    )
  }

  return {
    ok: true,
    guestName: outCheck.rows[0].customer_name,
    orders
  }
}

export async function closeOutCheck(
  pool: pg.Pool,
  input: { outCheckId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'closeOutCheck close cascade',
    pool.query<{ closed_count: number; existing_status: string | null }>(
      `
        with target as (
          select id, status
          from public.out_checks
          where id = $1
        ),
        closed as (
          update public.out_checks
          set status = 'closed',
              closed_at = now()
          where id in (select id from target where status = 'open')
          returning id
        ),
        archived_orders as (
          update public.orders
          set status = case when status = 'cancelled' then 'cancelled' else 'served' end,
              archived_at = now(),
              updated_at = now()
          where out_check_id in (select id from closed)
            and archived_at is null
          returning id
        )
        select
          (select count(*)::integer from closed) as closed_count,
          (select status from target limit 1) as existing_status
      `,
      [input.outCheckId]
    )
  )
  const row = result.rows[0]

  if (!row?.existing_status || row.closed_count === 0) {
    return mutationError(
      'Could not close the out check. It may already be closed.',
      400,
      'out_check_close_failed'
    )
  }

  return { ok: true }
}

export async function transferTableSessionToTab(
  pool: pg.Pool,
  input: { sessionId: string; tabAccountId: string; tableId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'transferTableSessionToTab transfer cascade',
    pool.query<{
      account_exists: boolean
      amount_cents: number
      duplicate_exists: boolean
      inserted_charge: boolean
      order_count: number
      session_exists: boolean
    }>(
      `
        with duplicate_charge as (
          select id
          from public.tab_charges
          where table_session_id = $1
          limit 1
        ),
        active_account as (
          select id
          from public.tab_accounts
          where id = $2
            and is_active = true
          for update
        ),
        active_session as (
          select id
          from public.table_sessions
          where id = $1
            and table_id = $3
            and status = 'active'
          for update
        ),
        charge_totals as (
          select
            coalesce(sum(total_cents), 0)::integer as amount_cents,
            count(*)::integer as order_count
          from public.orders
          where session_id = $1
            and table_id = $3
            and archived_at is null
            and status <> 'cancelled'
        ),
        inserted_charge as (
          insert into public.tab_charges (
            tab_account_id,
            source_type,
            table_session_id,
            amount_cents,
            order_count
          )
          select $2, 'table_session', $1, charge_totals.amount_cents, charge_totals.order_count
          from charge_totals
          where not exists (select 1 from duplicate_charge)
            and exists (select 1 from active_account)
            and exists (select 1 from active_session)
            and charge_totals.amount_cents > 0
            and charge_totals.order_count > 0
          on conflict (table_session_id) where table_session_id is not null do nothing
          returning id
        ),
        closed_session as (
          update public.table_sessions
          set status = 'closed',
              closed_at = now(),
              closed_reason = 'Transferred to tab'
          where id = $1
            and exists (select 1 from inserted_charge)
          returning id
        ),
        archived_orders as (
          update public.orders
          set archived_at = now(),
              updated_at = now()
          where session_id = $1
            and table_id = $3
            and archived_at is null
            and exists (select 1 from inserted_charge)
          returning id
        ),
        resolved_requests as (
          update public.service_requests
          set status = 'resolved',
              resolved_at = now()
          where session_id = $1
            and status = 'open'
            and exists (select 1 from inserted_charge)
          returning id
        )
        select
          exists(select 1 from duplicate_charge) as duplicate_exists,
          exists(select 1 from active_account) as account_exists,
          exists(select 1 from active_session) as session_exists,
          (select amount_cents from charge_totals) as amount_cents,
          (select order_count from charge_totals) as order_count,
          exists(select 1 from inserted_charge) as inserted_charge
      `,
      [input.sessionId, input.tabAccountId, input.tableId]
    )
  )
  const row = result.rows[0]

  if (row?.duplicate_exists) {
    return { ok: true }
  }

  if (!row?.account_exists) {
    return mutationError('Tab account could not be found.', 404, 'tab_not_found')
  }

  if (!row.session_exists) {
    return mutationError(
      'Table session could not be found or is already closed.',
      400,
      'table_session_tab_transfer_failed'
    )
  }

  if (row.amount_cents <= 0 || row.order_count <= 0) {
    return mutationError('There is no positive tab balance to transfer.', 400, 'tab_transfer_empty')
  }

  return { ok: true }
}

export async function transferOutCheckToTab(
  pool: pg.Pool,
  input: { outCheckId: string; tabAccountId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'transferOutCheckToTab transfer cascade',
    pool.query<{
      account_exists: boolean
      amount_cents: number
      duplicate_exists: boolean
      inserted_charge: boolean
      order_count: number
      out_check_exists: boolean
    }>(
      `
        with duplicate_charge as (
          select id
          from public.tab_charges
          where out_check_id = $1
          limit 1
        ),
        active_account as (
          select id
          from public.tab_accounts
          where id = $2
            and is_active = true
          for update
        ),
        open_out_check as (
          select id
          from public.out_checks
          where id = $1
            and status = 'open'
          for update
        ),
        charge_totals as (
          select
            coalesce(sum(total_cents), 0)::integer as amount_cents,
            count(*)::integer as order_count
          from public.orders
          where out_check_id = $1
            and archived_at is null
            and status <> 'cancelled'
        ),
        inserted_charge as (
          insert into public.tab_charges (
            tab_account_id,
            source_type,
            out_check_id,
            amount_cents,
            order_count
          )
          select $2, 'out_check', $1, charge_totals.amount_cents, charge_totals.order_count
          from charge_totals
          where not exists (select 1 from duplicate_charge)
            and exists (select 1 from active_account)
            and exists (select 1 from open_out_check)
            and charge_totals.amount_cents > 0
            and charge_totals.order_count > 0
          on conflict (out_check_id) where out_check_id is not null do nothing
          returning id
        ),
        closed_out_check as (
          update public.out_checks
          set status = 'closed',
              closed_at = now()
          where id = $1
            and exists (select 1 from inserted_charge)
          returning id
        ),
        archived_orders as (
          update public.orders
          set status = case when status = 'cancelled' then 'cancelled' else 'served' end,
              archived_at = now(),
              updated_at = now()
          where out_check_id = $1
            and archived_at is null
            and exists (select 1 from inserted_charge)
          returning id
        )
        select
          exists(select 1 from duplicate_charge) as duplicate_exists,
          exists(select 1 from active_account) as account_exists,
          exists(select 1 from open_out_check) as out_check_exists,
          (select amount_cents from charge_totals) as amount_cents,
          (select order_count from charge_totals) as order_count,
          exists(select 1 from inserted_charge) as inserted_charge
      `,
      [input.outCheckId, input.tabAccountId]
    )
  )
  const row = result.rows[0]

  if (row?.duplicate_exists) {
    return { ok: true }
  }

  if (!row?.account_exists) {
    return mutationError('Tab account could not be found.', 404, 'tab_not_found')
  }

  if (!row.out_check_exists) {
    return mutationError(
      'Out check could not be found or is already closed.',
      400,
      'out_check_tab_transfer_failed'
    )
  }

  if (row.amount_cents <= 0 || row.order_count <= 0) {
    return mutationError('There is no positive tab balance to transfer.', 400, 'tab_transfer_empty')
  }

  return { ok: true }
}
