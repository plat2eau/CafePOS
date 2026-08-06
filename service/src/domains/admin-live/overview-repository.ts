import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'

const ADMIN_OVERVIEW_CACHE_TTL_MS = 1000
const adminOverviewCache = new Map<string, { data: AdminOverview; expiresAt: number }>()

type AdminOverview = {
  generatedAt: string
  orders: unknown[]
  outChecks: unknown[]
  serviceRequests: unknown[]
  sessions: unknown[]
}

export function invalidateAdminOverviewCache(input?: { cafeId?: string }) {
  if (input?.cafeId) {
    adminOverviewCache.delete(input.cafeId)
    return
  }

  adminOverviewCache.clear()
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
  context: CafeRequestContext,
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
              left join public.table_sessions on table_sessions.cafe_id = orders.cafe_id
                and table_sessions.id = orders.session_id
              where orders.cafe_id = $1
                and orders.archived_at is null
                and ($2::uuid[] is null or orders.out_check_id = any($2::uuid[]))
              order by orders.created_at desc
              limit 1000
            `,
            [context.cafeId, options.outCheckIds ?? null]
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
              where cafe_id = $1
                and order_id = any($2::uuid[])
            `,
            [context.cafeId, orderIds]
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

export async function getAdminOverview(
  pool: pg.Pool,
  context: CafeRequestContext,
  traceId?: string
) {
  const cached = adminOverviewCache.get(context.cafeId)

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
          where cafe_id = $1
            and status = 'active'
          order by last_active_at desc
        `,
        [context.cafeId]
      )
    ),
    timedQuery(
      traceId,
      'getAdminOverview select open out_checks',
      pool.query(
        `
          select id, customer_name, customer_phone, created_at
          from public.out_checks
          where cafe_id = $1
            and status = 'open'
          order by created_at desc
        `,
        [context.cafeId]
      )
    )
  ])
  const outCheckIds = outChecks.rows.map((outCheck) => outCheck.id)
  const [orders, openOutCheckOrders, serviceRequests] = await Promise.all([
    fetchOrdersWithItems(pool, context, { traceId }),
    fetchOrdersWithItems(pool, context, { outCheckIds, traceId }),
    sessions.rows.length > 0
      ? timedQuery(
          traceId,
          'getAdminOverview select open service_requests',
          pool.query(
            `
              select id, table_id, session_id, request_type, note, status, created_at
              from public.service_requests
              where cafe_id = $1
                and session_id = any($2::uuid[])
                and status = 'open'
              order by created_at desc
              limit 20
            `,
            [context.cafeId, sessions.rows.map((session) => session.id)]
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

  adminOverviewCache.set(context.cafeId, {
    data: overview,
    expiresAt: Date.now() + ADMIN_OVERVIEW_CACHE_TTL_MS
  })

  return overview
}
