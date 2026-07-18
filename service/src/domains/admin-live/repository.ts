import type pg from 'pg'

type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

type MenuItemRow = {
  id: string
  name: string
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  is_available: boolean
}

const ADMIN_OVERVIEW_CACHE_TTL_MS = 1000
let adminOverviewCache: { data: any; expiresAt: number } | null = null

export function invalidateAdminOverviewCache() {
  adminOverviewCache = null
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

async function fetchOrdersWithItems(
  pool: pg.Pool,
  options: { outCheckIds?: string[]; traceId?: string } = {}
) {
  const orders =
    options.outCheckIds && options.outCheckIds.length === 0
      ? { rows: [] }
      : await timedQuery(
          options.traceId,
          options.outCheckIds
            ? 'getAdminOverview select open out_check orders'
            : 'getAdminOverview select active orders',
          pool.query(
            `
              select
                orders.id,
                orders.table_id,
                orders.out_check_id,
                orders.created_at,
                orders.status,
                orders.note,
                orders.total_cents,
                orders.session_id,
                orders.ordered_by_name,
                orders.ordered_by_phone,
                table_sessions.guest_name
              from public.orders
              left join public.table_sessions on table_sessions.id = orders.session_id
              where orders.archived_at is null
                and ($1::uuid[] is null or orders.out_check_id = any($1::uuid[]))
              order by orders.created_at desc
              limit 1000
            `,
            [options.outCheckIds ?? null]
          )
        )
  const orderIds = orders.rows.map((order) => order.id)
  const orderItems =
    orderIds.length > 0
      ? await timedQuery(
          options.traceId,
          options.outCheckIds
            ? 'getAdminOverview select open out_check order_items'
            : 'getAdminOverview select active order_items',
          pool.query(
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
        )
      : { rows: [] }
  const itemsByOrderId = new Map<string, unknown[]>()

  for (const item of orderItems.rows) {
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
    created_at: order.created_at.toISOString(),
    status: order.status,
    note: order.note,
    total_cents: order.total_cents,
    session_id: order.session_id,
    guest_name: order.guest_name,
    ordered_by_name: order.ordered_by_name,
    ordered_by_phone: order.ordered_by_phone,
    items: itemsByOrderId.get(order.id) ?? []
  }))
}

export async function getAdminOverview(pool: pg.Pool, traceId?: string) {
  const cached = adminOverviewCache

  if (cached && cached.expiresAt > Date.now()) {
    logDbTiming(traceId, 'getAdminOverview cache hit', performance.now())
    return cached.data
  }

  const [sessions, outChecks] = await Promise.all([
    timedQuery(
      traceId,
      'getAdminOverview select active sessions',
      pool.query(
        `
          select id, table_id, guest_name, guest_phone, started_at, last_active_at, session_pin
          from public.table_sessions
          where status = 'active'
          order by last_active_at desc
        `
      )
    ),
    timedQuery(
      traceId,
      'getAdminOverview select open out_checks',
      pool.query(
        `
          select id, customer_name, customer_phone, created_at
          from public.out_checks
          where status = 'open'
          order by created_at desc
        `
      )
    )
  ])
  const outCheckIds = outChecks.rows.map((outCheck) => outCheck.id)
  const [orders, openOutCheckOrders, serviceRequests] = await Promise.all([
    fetchOrdersWithItems(pool, { traceId }),
    fetchOrdersWithItems(pool, { outCheckIds, traceId }),
    sessions.rows.length > 0
      ? timedQuery(
          traceId,
          'getAdminOverview select open service_requests',
          pool.query(
            `
              select id, table_id, session_id, request_type, note, status, created_at
              from public.service_requests
              where session_id = any($1::uuid[])
                and status = 'open'
              order by created_at desc
              limit 20
            `,
            [sessions.rows.map((session) => session.id)]
          )
        )
      : Promise.resolve({ rows: [] })
  ])
  const sessionNameById = new Map(sessions.rows.map((session) => [session.id, session.guest_name]))

  const overview = {
    generatedAt: new Date().toISOString(),
    sessions: sessions.rows.map((session) => ({
      id: session.id,
      table_id: session.table_id,
      guest_name: session.guest_name,
      guest_phone: session.guest_phone,
      started_at: session.started_at?.toISOString?.() ?? session.started_at,
      last_active_at: session.last_active_at?.toISOString?.() ?? session.last_active_at,
      session_pin: session.session_pin
    })),
    outChecks: outChecks.rows.map((outCheck) => ({
      id: outCheck.id,
      customer_name: outCheck.customer_name,
      customer_phone: outCheck.customer_phone,
      created_at: outCheck.created_at.toISOString(),
      orders: openOutCheckOrders.filter((order) => order.out_check_id === outCheck.id)
    })),
    orders,
    serviceRequests: serviceRequests.rows.map((request) => ({
      id: request.id,
      table_id: request.table_id,
      session_id: request.session_id,
      request_type: request.request_type,
      note: request.note,
      status: request.status,
      created_at: request.created_at.toISOString(),
      guest_name: sessionNameById.get(request.session_id) ?? null
    }))
  }

  adminOverviewCache = {
    data: overview,
    expiresAt: Date.now() + ADMIN_OVERVIEW_CACHE_TTL_MS
  }

  return overview
}

export async function updateOrderStatus(
  pool: pg.Pool,
  input: { nextStatus: string; orderId: string; tableId: string }
): Promise<MutationResult> {
  const order = await pool.query('select id from public.orders where id = $1 and table_id = $2', [
    input.orderId,
    input.tableId
  ])

  if (!order.rows[0]) {
    return mutationError('That order could not be found for this table.', 404, 'order_not_found')
  }

  await pool.query('update public.orders set status = $1, updated_at = now() where id = $2', [
    input.nextStatus,
    input.orderId
  ])

  return { ok: true }
}

export async function updateOrderItem(
  pool: pg.Pool,
  input: { action: 'decrement' | 'remove'; itemId: string; orderId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'updateOrderItem mutate item and recalculate order',
    pool.query<{
      item_existed: boolean
      order_existed: boolean
      table_id: string | null
      total_cents: number | null
    }>(
      `
        with target_order as (
          select id, table_id, status
          from public.orders
          where id = $1
            and archived_at is null
        ),
        target_item as (
          select id, quantity, unit_price_cents, line_total_cents
          from public.order_items
          where id = $2
            and order_id = $1
        ),
        updated_item as (
          update public.order_items
          set quantity = quantity - 1,
              line_total_cents = unit_price_cents * (quantity - 1)
          where id in (
            select id
            from target_item
            where $3 = 'decrement'
              and quantity > 1
          )
          returning id
        ),
        deleted_item as (
          delete from public.order_items
          where id in (
            select id
            from target_item
            where $3 = 'remove'
              or ($3 = 'decrement' and quantity <= 1)
          )
          returning id
        ),
        next_total as (
          select coalesce(
            sum(
              case
                when order_items.id = target_item.id and $3 = 'decrement' and target_item.quantity > 1
                  then target_item.line_total_cents - target_item.unit_price_cents
                when order_items.id = target_item.id then 0
                else order_items.line_total_cents
              end
            ),
            0
          )::integer as total_cents
          from target_order
          join public.order_items on order_items.order_id = target_order.id
          left join target_item on target_item.id = order_items.id
        ),
        updated_order as (
          update public.orders
          set status = case
                when (select total_cents from next_total) = 0 then 'cancelled'
                else orders.status
              end,
              total_cents = (select total_cents from next_total),
              updated_at = now()
          where id in (select id from target_order)
            and exists (select 1 from target_item)
          returning table_id, total_cents
        )
        select
          exists(select 1 from target_order) as order_existed,
          exists(select 1 from target_item) as item_existed,
          (select table_id from updated_order limit 1) as table_id,
          (select total_cents from updated_order limit 1) as total_cents
      `,
      [input.orderId, input.itemId, input.action]
    )
  )
  const row = result.rows[0]

  if (!row?.order_existed) {
    return mutationError('That order could not be found.', 404, 'order_not_found')
  }

  if (!row.item_existed) {
    return mutationError('That order item could not be found.', 404, 'order_item_not_found')
  }

  return {
    ok: true,
    tableId: row.table_id,
    message:
      row.total_cents === 0
        ? 'Last item removed and order cancelled.'
        : input.action === 'decrement'
          ? 'Order item quantity updated.'
          : 'Order item removed.'
  }
}

export async function clearTableSession(
  pool: pg.Pool,
  input: { sessionId: string; tableId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'clearTableSession close session cascade',
    pool.query<{ closed_count: number; existing_status: string | null }>(
      `
        with target as (
          select id, status
          from public.table_sessions
          where id = $1
            and table_id = $2
        ),
        closed as (
          update public.table_sessions
          set status = 'closed',
              closed_at = now(),
              closed_reason = 'Cleared by staff'
          where id in (select id from target where status = 'active')
          returning id
        ),
        archived_orders as (
          update public.orders
          set archived_at = now(),
              updated_at = now()
          where session_id in (select id from closed)
            and archived_at is null
          returning id
        ),
        resolved_requests as (
          update public.service_requests
          set status = 'resolved',
              resolved_at = now()
          where session_id in (select id from closed)
            and status = 'open'
          returning id
        )
        select
          (select count(*)::integer from closed) as closed_count,
          (select status from target limit 1) as existing_status
      `,
      [input.sessionId, input.tableId]
    )
  )
  const row = result.rows[0]

  if (!row?.existing_status) {
    return mutationError('Table session could not be found.', 404, 'session_not_found')
  }

  if (row.closed_count === 0) {
    return mutationError('Table session is not active.', 400, 'session_inactive')
  }

  return { ok: true }
}

export async function createAdminOrder(
  pool: pg.Pool,
  input: any,
  traceId?: string
): Promise<MutationResult> {
  const connectStartedAt = performance.now()
  const client = await pool.connect()
  logDbTiming(traceId, 'createAdminOrder pool.connect', connectStartedAt)

  try {
    let transactionStarted = false
    const beginTransaction = async () => {
      if (transactionStarted) {
        return
      }

      await timedQuery(traceId, 'createAdminOrder begin', client.query('begin'))
      transactionStarted = true
    }
    let sessionId: string | null = null
    let outCheckId: string | null = input.outCheckId ?? null
    let createdSession = false
    let createdOutCheck = false
    let customerName = input.customerName || 'Guest'
    let customerPhone = input.customerPhone || ''

    if (input.orderType === 'table') {
      const table = await timedQuery(
        traceId,
        'createAdminOrder select table',
        client.query('select id, is_active from public.tables where id = $1', [input.tableId])
      )

      if (!table.rows[0]) {
        return mutationError('That table could not be found.', 404, 'table_not_found')
      }

      if (!table.rows[0].is_active) {
        return mutationError('That table is inactive right now.', 400, 'table_inactive')
      }

      const existing = await timedQuery(
        traceId,
        'createAdminOrder select active table session',
        client.query(
          `
            select id
            from public.table_sessions
            where table_id = $1
              and status = 'active'
            limit 1
          `,
          [input.tableId]
        )
      )
      sessionId = existing.rows[0]?.id ?? null

      if (!sessionId) {
        await beginTransaction()
        const created = await timedQuery(
          traceId,
          'createAdminOrder insert table session',
          client.query<{ id: string }>(
            `
              insert into public.table_sessions (table_id, guest_name, guest_phone, last_active_at)
              values ($1, 'Guest', null, now())
              returning id
            `,
            [input.tableId]
          )
        )
        sessionId = created.rows[0].id
        createdSession = true
      }
    } else if (outCheckId) {
      const outCheck = await timedQuery(
        traceId,
        'createAdminOrder select out_check',
        client.query(
          'select id, customer_name, customer_phone, status from public.out_checks where id = $1',
          [outCheckId]
        )
      )

      if (!outCheck.rows[0]) {
        return mutationError('That out check could not be found.', 404, 'out_check_not_found')
      }

      if (outCheck.rows[0].status !== 'open') {
        return mutationError('That out check is already closed.', 400, 'out_check_closed')
      }

      customerName = outCheck.rows[0].customer_name
      customerPhone = outCheck.rows[0].customer_phone ?? ''
    } else {
      await beginTransaction()
      const outCheck = await timedQuery(
        traceId,
        'createAdminOrder insert out_check',
        client.query<{ id: string }>(
          'insert into public.out_checks (customer_name, customer_phone) values ($1, $2) returning id',
          [customerName, customerPhone || null]
        )
      )
      outCheckId = outCheck.rows[0].id
      createdOutCheck = true
    }

    const uniqueItemIds = Array.from(new Set((input.items ?? []).map((item: any) => item.itemId)))
    const menuItems =
      uniqueItemIds.length > 0
        ? await timedQuery(
            traceId,
            'createAdminOrder select menu_items',
            client.query<MenuItemRow>(
              `
                select id, name, price_cents, half_price_cents, full_price_cents, is_available
                from public.menu_items
                where id = any($1::text[])
              `,
              [uniqueItemIds]
            )
          )
        : { rows: [] }
    const menuItemMap = new Map(menuItems.rows.map((item) => [item.id, item]))
    const normalizedItems: Array<{
      itemName: string
      lineTotalCents: number
      menuItemId: string | null
      portion: 'half' | 'full' | null
      quantity: number
      unitPriceCents: number
    }> = []
    let totalCents = 0

    for (const requestedItem of input.items ?? []) {
      const menuItem = menuItemMap.get(requestedItem.itemId)

      if (!menuItem || !menuItem.is_available) {
        throw new Error('Invalid menu item.')
      }

      const portionEnabled =
        (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
      let portion = requestedItem.portion

      if (!portion && portionEnabled) portion = 'full'

      const unitPriceCents =
        portion === 'half'
          ? menuItem.half_price_cents
          : portion === 'full'
            ? menuItem.full_price_cents
            : menuItem.price_cents

      if (typeof unitPriceCents !== 'number') throw new Error('Invalid menu item price.')

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents
      normalizedItems.push({
        menuItemId: menuItem.id,
        portion,
        itemName: portion
          ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})`
          : menuItem.name,
        unitPriceCents,
        quantity: requestedItem.quantity,
        lineTotalCents
      })
    }

    for (const customItem of input.customItems ?? []) {
      const lineTotalCents = customItem.unitPriceCents * customItem.quantity
      totalCents += lineTotalCents
      normalizedItems.push({
        menuItemId: null,
        portion: null,
        itemName: customItem.name,
        unitPriceCents: customItem.unitPriceCents,
        quantity: customItem.quantity,
        lineTotalCents
      })
    }

    if (normalizedItems.length === 0) {
      if (transactionStarted) {
        await timedQuery(traceId, 'createAdminOrder rollback empty order', client.query('rollback'))
      }
      return mutationError('Add at least one item to the order.', 400, 'order_items_required')
    }

    await timedQuery(
      traceId,
      'createAdminOrder insert order with items',
      client.query<{ id: string }>(
        `
          with created_order as (
            insert into public.orders (
              order_type,
              session_id,
              table_id,
              out_check_id,
              ordered_by_name,
              ordered_by_phone,
              note,
              total_cents
            )
            values ($1, $2, $3, $4, $5, $6, $7, $8)
            returning id
          ),
          inserted_items as (
            insert into public.order_items (
              order_id,
              menu_item_id,
              item_name,
              portion,
              unit_price_cents,
              quantity,
              line_total_cents
            )
            select
              created_order.id,
              items.menu_item_id,
              items.item_name,
              items.portion,
              items.unit_price_cents,
              items.quantity,
              items.line_total_cents
            from created_order
            cross join jsonb_to_recordset($9::jsonb) as items(
              menu_item_id text,
              item_name text,
              portion text,
              unit_price_cents integer,
              quantity integer,
              line_total_cents integer
            )
            returning order_id
          )
          select id from created_order
        `,
        [
          input.orderType,
          input.orderType === 'table' ? sessionId : null,
          input.orderType === 'table' ? input.tableId : null,
          input.orderType === 'out' ? outCheckId : null,
          input.orderType === 'table' ? 'Admin' : customerName,
          input.orderType === 'table' ? '' : customerPhone,
          input.note,
          totalCents,
          JSON.stringify(
            normalizedItems.map((item) => ({
              menu_item_id: item.menuItemId,
              item_name: item.itemName,
              portion: item.portion,
              unit_price_cents: item.unitPriceCents,
              quantity: item.quantity,
              line_total_cents: item.lineTotalCents
            }))
          )
        ]
      )
    )

    if (transactionStarted) {
      await timedQuery(traceId, 'createAdminOrder commit', client.query('commit'))
    }

    return {
      ok: true,
      outCheckId,
      createdSession,
      createdOutCheck,
      revalidateTableId: input.orderType === 'table' ? input.tableId ?? null : null
    }
  } catch {
    await timedQuery(traceId, 'createAdminOrder rollback error', client.query('rollback').catch(() => undefined))
    return mutationError('One or more selected items are unavailable.', 400, 'order_item_unavailable')
  } finally {
    client.release()
  }
}
