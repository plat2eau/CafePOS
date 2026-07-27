import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import {
  createStatusBreakdown,
  createTrendPoints,
  getBusinessDateKey,
  getDateTimeParts,
  resolveDashboardRange,
  toIso
} from './dashboard-helpers.js'
export { getSchemaReadinessReport } from './schema-readiness-repository.js'

type DashboardRangeInput = {
  fromTimestamp?: number | string | null
  toTimestamp?: number | string | null
  timezone?: string
}

type TopItem = {
  itemName: string
  quantity: number
  revenueCents: number
}

export async function getAdminDashboard(
  pool: pg.Pool,
  context: CafeRequestContext,
  options?: DashboardRangeInput
) {
  const range = resolveDashboardRange(options)
  const [ordersResult, sessionsResult, serviceRequestsResult] = await Promise.all([
    pool.query(
      `
        select
          id,
          table_id,
          session_id,
          out_check_id,
          status,
          note,
          total_cents,
          created_at,
          ordered_by_name,
          ordered_by_phone
        from public.orders
        where cafe_id = $1
          and created_at >= $2
          and created_at < $3
        order by created_at asc
      `,
      [context.cafeId, range.startAt, range.endAt]
    ),
    pool.query(
      `
        select id, table_id, guest_name, started_at
        from public.table_sessions
        where cafe_id = $1
          and status = 'active'
      `,
      [context.cafeId]
    ),
    pool.query(
      `
        select id, table_id, session_id, created_at
        from public.service_requests
        where cafe_id = $1
          and status = 'open'
        order by created_at asc
      `,
      [context.cafeId]
    )
  ])
  const orders = ordersResult.rows
  const activeSessions = sessionsResult.rows
  const openServiceRequests = serviceRequestsResult.rows
  const orderIds = orders.map((order) => order.id)
  const nonCancelledOrders = orders.filter((order) => order.status !== 'cancelled')
  const nonCancelledOrderIds = new Set(nonCancelledOrders.map((order) => order.id))
  const orderItemsResult =
    orderIds.length > 0
      ? await pool.query(
          `
            select order_id, item_name, portion, quantity, line_total_cents
            from public.order_items
            where cafe_id = $1
              and order_id = any($2::uuid[])
          `,
          [context.cafeId, orderIds]
        )
      : { rows: [] }
  const orderSessionIds = Array.from(
    new Set(orders.map((order) => order.session_id).filter(Boolean))
  )
  const orderSessionsResult =
    orderSessionIds.length > 0
      ? await pool.query(
          `
            select id, table_id, guest_name, guest_phone, started_at
            from public.table_sessions
            where cafe_id = $1
              and id = any($2::uuid[])
          `,
          [context.cafeId, orderSessionIds]
        )
      : { rows: [] }
  const orderOutCheckIds = Array.from(
    new Set(orders.map((order) => order.out_check_id).filter(Boolean))
  )
  const orderTableIds = Array.from(new Set(orders.map((order) => order.table_id).filter(Boolean)))
  const [outChecksResult, tablesResult] = await Promise.all([
    orderOutCheckIds.length > 0
      ? pool.query(
          `
            select id, customer_name, customer_phone, created_at
            from public.out_checks
            where cafe_id = $1
              and id = any($2::uuid[])
          `,
          [context.cafeId, orderOutCheckIds]
        )
      : Promise.resolve({ rows: [] }),
    orderTableIds.length > 0
      ? pool.query(
          `
            select id, label
            from public.tables
            where cafe_id = $1
              and id = any($2::text[])
          `,
          [context.cafeId, orderTableIds]
        )
      : Promise.resolve({ rows: [] })
  ])
  const sessionGuestById = new Map(
    orderSessionsResult.rows.map((session) => [
      session.id,
      {
        tableId: session.table_id,
        guestName: session.guest_name,
        guestPhone: session.guest_phone,
        startedAt: toIso(session.started_at)
      }
    ])
  )
  const outCheckById = new Map(outChecksResult.rows.map((outCheck) => [outCheck.id, outCheck]))
  const tableLabelById = new Map(tablesResult.rows.map((table) => [table.id, table.label]))
  const orderItemsByOrderId = new Map<string, Array<{
    itemName: string
    lineTotalCents: number
    portion: 'half' | 'full' | null
    quantity: number
  }>>()

  for (const item of orderItemsResult.rows) {
    const orderItems = orderItemsByOrderId.get(item.order_id) ?? []

    orderItems.push({
      itemName: item.item_name,
      portion: item.portion,
      quantity: item.quantity,
      lineTotalCents: item.line_total_cents
    })
    orderItemsByOrderId.set(item.order_id, orderItems)
  }

  const dashboardOrders = [...orders]
    .sort((left, right) => right.created_at.getTime() - left.created_at.getTime())
    .map((order) => {
      const sessionGuest = order.session_id ? sessionGuestById.get(order.session_id) : null
      const outCheck = order.out_check_id ? outCheckById.get(order.out_check_id) : null

      return {
        id: order.id,
        sessionId: order.session_id,
        outCheckId: order.out_check_id,
        tableId: order.table_id,
        tableLabel: order.table_id ? tableLabelById.get(order.table_id) ?? null : null,
        createdAt: toIso(order.created_at),
        status: order.status,
        note: order.note,
        totalCents: order.total_cents,
        orderedByName: order.ordered_by_name,
        orderedByPhone: order.ordered_by_phone ?? '',
        guestName: sessionGuest?.guestName ?? null,
        guestPhone: sessionGuest?.guestPhone ?? null,
        sessionStartedAt: sessionGuest?.startedAt ?? null,
        outCheckCustomerName: outCheck?.customer_name ?? null,
        outCheckCustomerPhone: outCheck?.customer_phone ?? null,
        outCheckCreatedAt: outCheck ? toIso(outCheck.created_at) : null,
        items: orderItemsByOrderId.get(order.id) ?? []
      }
    })
  const statusBreakdown = createStatusBreakdown()
  const itemMetrics = new Map<string, TopItem>()
  const trendGranularity = range.fromDate === range.toDate ? 'hour' : 'day'
  const trendPoints = createTrendPoints(range)
  const trendPointByKey = new Map(trendPoints.map((point) => [point.key, point]))
  let salesCents = 0
  let tableSalesCents = 0
  let outOrderSalesCents = 0
  let tableOrderCount = 0
  let outOrderCount = 0
  let cancelledOrderCount = 0
  let cancelledValueCents = 0

  for (const order of orders) {
    statusBreakdown[order.status as keyof typeof statusBreakdown] += 1

    if (order.status === 'cancelled') {
      cancelledOrderCount += 1
      cancelledValueCents += order.total_cents
      continue
    }

    salesCents += order.total_cents

    if (order.table_id) {
      tableSalesCents += order.total_cents
      tableOrderCount += 1
    } else {
      outOrderSalesCents += order.total_cents
      outOrderCount += 1
    }

    const orderDate = order.created_at as Date
    const trendKey =
      trendGranularity === 'hour'
        ? getDateTimeParts(orderDate, range.timezone).hour.toString()
        : getBusinessDateKey(orderDate, range.timezone)
    const trendPoint = trendPointByKey.get(trendKey)

    if (trendPoint) {
      trendPoint.revenueCents += order.total_cents
      trendPoint.orderCount += 1
    }
  }

  for (const item of orderItemsResult.rows) {
    if (!nonCancelledOrderIds.has(item.order_id)) {
      continue
    }

    const existing = itemMetrics.get(item.item_name)
    if (existing) {
      existing.quantity += item.quantity
      existing.revenueCents += item.line_total_cents
      continue
    }

    itemMetrics.set(item.item_name, {
      itemName: item.item_name,
      quantity: item.quantity,
      revenueCents: item.line_total_cents
    })
  }

  const rankedItems = Array.from(itemMetrics.values())
  const now = Date.now()
  const oldestOpenRequestMinutes =
    openServiceRequests.length > 0
      ? Math.max(
          0,
          Math.floor((now - openServiceRequests[0].created_at.getTime()) / 60000)
        )
      : null
  const longestOpenTableSession = activeSessions.reduce<{
    durationMinutes: number
    guestName: string
    startedAt: string
    tableId: string
  } | null>((longest, session) => {
    const durationMinutes = Math.max(
      0,
      Math.floor((now - session.started_at.getTime()) / 60000)
    )

    if (!longest || durationMinutes > longest.durationMinutes) {
      return {
        tableId: session.table_id,
        guestName: session.guest_name,
        durationMinutes,
        startedAt: toIso(session.started_at)!
      }
    }

    return longest
  }, null)
  const orderCount = nonCancelledOrders.length

  return {
    range,
    generatedAt: new Date().toISOString(),
    kpis: {
      salesCents,
      orderCount,
      averageOrderValueCents: orderCount > 0 ? Math.round(salesCents / orderCount) : 0,
      activeTablesNow: activeSessions.length
    },
    salesMix: {
      tableSalesCents,
      outOrderSalesCents,
      tableOrderCount,
      outOrderCount,
      statusBreakdown,
      cancelledOrderCount,
      cancelledValueCents
    },
    topItemsByQuantity: [...rankedItems]
      .sort((left, right) => right.quantity - left.quantity || right.revenueCents - left.revenueCents)
      .slice(0, 5),
    topItemsByRevenue: [...rankedItems]
      .sort((left, right) => right.revenueCents - left.revenueCents || right.quantity - left.quantity)
      .slice(0, 5),
    trendGranularity,
    salesTrend: trendPoints.map((point) => ({
      key: point.key,
      label: point.label,
      revenueCents: point.revenueCents
    })),
    orderTrend: trendPoints.map((point) => ({
      key: point.key,
      label: point.label,
      orderCount: point.orderCount
    })),
    orders: dashboardOrders,
    opsSnapshot: {
      openServiceRequests: openServiceRequests.length,
      oldestOpenRequestMinutes,
      occupiedTables: activeSessions.length,
      longestOpenTableSession
    }
  }
}
