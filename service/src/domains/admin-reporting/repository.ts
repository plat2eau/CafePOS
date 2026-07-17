import type pg from 'pg'

type DashboardRangeInput = {
  fromTimestamp?: number | string | null
  toTimestamp?: number | string | null
  timezone?: string
}

type DateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

type DateOnlyParts = Pick<DateTimeParts, 'year' | 'month' | 'day'>

type DashboardTrendPoint = {
  key: string
  label: string
  revenueCents: number
  orderCount: number
}

type TopItem = {
  itemName: string
  quantity: number
  revenueCents: number
}

const businessDayStartHour = 7
const defaultBusinessTimezone = 'Asia/Kolkata'
const formatterCache = new Map<string, Intl.DateTimeFormat>()

function toIso(value: Date | string | null): string | null {
  if (value === null) return null
  return value instanceof Date ? value.toISOString() : value
}

function normalizeBusinessTimezone(timezone?: string | null) {
  const candidate = timezone?.trim() || defaultBusinessTimezone

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date())
    return candidate
  } catch {
    return defaultBusinessTimezone
  }
}

function getPartsFormatter(timezone: string) {
  const key = `parts:${timezone}`

  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      })
    )
  }

  return formatterCache.get(key)!
}

function getDateLabelFormatter(timezone: string) {
  const key = `label:${timezone}`

  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.DateTimeFormat('en-IN', {
        timeZone: timezone,
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    )
  }

  return formatterCache.get(key)!
}

function getDateTimeParts(date: Date, timezone: string): DateTimeParts {
  const parts = getPartsFormatter(timezone).formatToParts(date)
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number.parseInt(part.value, 10)])
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second
  }
}

function getTimeZoneOffsetMs(date: Date, timezone: string) {
  const parts = getDateTimeParts(date, timezone)

  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    date.getTime()
  )
}

function zonedDateTimeToUtc(parts: DateTimeParts, timezone: string) {
  const utcGuess = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  )
  const offset = getTimeZoneOffsetMs(utcGuess, timezone)

  return new Date(utcGuess.getTime() - offset)
}

function addCivilDays(year: number, month: number, day: number, days: number) {
  const next = new Date(Date.UTC(year, month - 1, day + days))

  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate()
  }
}

function padDatePart(value: number) {
  return value.toString().padStart(2, '0')
}

function formatDateKey(parts: DateOnlyParts) {
  return `${parts.year}-${padDatePart(parts.month)}-${padDatePart(parts.day)}`
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map((part) => Number.parseInt(part, 10))

  if (!year || !month || !day) {
    return null
  }

  return { year, month, day }
}

function getBusinessDateParts(date: Date, timezone: string): DateOnlyParts {
  const parts = getDateTimeParts(date, timezone)

  if (parts.hour < businessDayStartHour) {
    return addCivilDays(parts.year, parts.month, parts.day, -1)
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day
  }
}

function getBusinessDateKey(date: Date, timezone: string) {
  return formatDateKey(getBusinessDateParts(date, timezone))
}

function businessDateToRange(parts: DateOnlyParts, timezone: string) {
  const next = addCivilDays(parts.year, parts.month, parts.day, 1)
  const startAt = zonedDateTimeToUtc(
    {
      ...parts,
      hour: businessDayStartHour,
      minute: 0,
      second: 0
    },
    timezone
  )
  const endAt = zonedDateTimeToUtc(
    {
      ...next,
      hour: businessDayStartHour,
      minute: 0,
      second: 0
    },
    timezone
  )

  return { startAt, endAt }
}

function getBusinessDateLabel(dateKey: string, timezone: string) {
  const parsed = parseDateKey(dateKey)

  if (!parsed) {
    return dateKey
  }

  const labelDate = zonedDateTimeToUtc(
    {
      ...parsed,
      hour: 12,
      minute: 0,
      second: 0
    },
    timezone
  )

  return getDateLabelFormatter(timezone).format(labelDate)
}

function toUnixSeconds(date: Date) {
  return Math.floor(date.getTime() / 1000)
}

function parseUnixSeconds(value?: number | string | null) {
  if (value === undefined || value === null || value === '') {
    return null
  }

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null
  }

  return Math.floor(parsed > 9999999999 ? parsed / 1000 : parsed)
}

function buildRangeLabel(fromDateKey: string, toDateKey: string, timezone: string) {
  const fromLabel = getBusinessDateLabel(fromDateKey, timezone)

  if (fromDateKey === toDateKey) {
    return fromLabel
  }

  return `${fromLabel} - ${getBusinessDateLabel(toDateKey, timezone)}`
}

function getTodayDashboardRange(timezone: string, isFallback = false) {
  const now = new Date()
  const today = getBusinessDateParts(now, timezone)
  const fromDate = formatDateKey(today)
  const { startAt, endAt } = businessDateToRange(today, timezone)

  return {
    timezone,
    fromDate,
    toDate: fromDate,
    fromTimestamp: toUnixSeconds(startAt),
    toTimestamp: toUnixSeconds(endAt),
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    label: getBusinessDateLabel(fromDate, timezone),
    isFallback
  }
}

function resolveDashboardRange(options?: DashboardRangeInput) {
  const timezone = normalizeBusinessTimezone(options?.timezone)
  const fromTimestamp = parseUnixSeconds(options?.fromTimestamp)
  const toTimestamp = parseUnixSeconds(options?.toTimestamp)

  if (fromTimestamp === null && toTimestamp === null) {
    return getTodayDashboardRange(timezone)
  }

  if (fromTimestamp === null || toTimestamp === null || fromTimestamp >= toTimestamp) {
    return getTodayDashboardRange(timezone, true)
  }

  const startAt = new Date(fromTimestamp * 1000)
  const endAt = new Date(toTimestamp * 1000)

  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    return getTodayDashboardRange(timezone, true)
  }

  const displayEndAt = new Date(endAt.getTime() - 1)
  const fromDate = getBusinessDateKey(startAt, timezone)
  const toDate = getBusinessDateKey(displayEndAt, timezone)

  return {
    timezone,
    fromDate,
    toDate,
    fromTimestamp,
    toTimestamp,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    label: buildRangeLabel(fromDate, toDate, timezone),
    isFallback: false
  }
}

function createStatusBreakdown() {
  return {
    placed: 0,
    preparing: 0,
    served: 0,
    cancelled: 0
  }
}

function getHourLabel(hour: number) {
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const normalizedHour = hour % 12 === 0 ? 12 : hour % 12
  return `${normalizedHour} ${suffix}`
}

function createTrendPoints(range: ReturnType<typeof resolveDashboardRange>): DashboardTrendPoint[] {
  if (range.fromDate === range.toDate) {
    return Array.from({ length: 24 }, (_, index) => {
      const hour = (businessDayStartHour + index) % 24

      return {
        key: hour.toString(),
        label: getHourLabel(hour),
        revenueCents: 0,
        orderCount: 0
      }
    })
  }

  const from = parseDateKey(range.fromDate)
  const to = parseDateKey(range.toDate)

  if (!from || !to) {
    return []
  }

  const points: DashboardTrendPoint[] = []
  const cursor = new Date(Date.UTC(from.year, from.month - 1, from.day))
  const end = new Date(Date.UTC(to.year, to.month - 1, to.day))

  while (cursor.getTime() <= end.getTime()) {
    const key = formatDateKey({
      year: cursor.getUTCFullYear(),
      month: cursor.getUTCMonth() + 1,
      day: cursor.getUTCDate()
    })

    points.push({
      key,
      label: getBusinessDateLabel(key, range.timezone),
      revenueCents: 0,
      orderCount: 0
    })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return points
}

export async function getAdminDashboard(pool: pg.Pool, options?: DashboardRangeInput) {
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
        where created_at >= $1
          and created_at < $2
        order by created_at asc
      `,
      [range.startAt, range.endAt]
    ),
    pool.query(
      `
        select id, table_id, guest_name, started_at
        from public.table_sessions
        where status = 'active'
      `
    ),
    pool.query(
      `
        select id, table_id, session_id, created_at
        from public.service_requests
        where status = 'open'
        order by created_at asc
      `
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
            where order_id = any($1::uuid[])
          `,
          [orderIds]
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
            where id = any($1::uuid[])
          `,
          [orderSessionIds]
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
            where id = any($1::uuid[])
          `,
          [orderOutCheckIds]
        )
      : Promise.resolve({ rows: [] }),
    orderTableIds.length > 0
      ? pool.query(
          `
            select id, label
            from public.tables
            where id = any($1::text[])
          `,
          [orderTableIds]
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

async function runSchemaCheck(pool: pg.Pool, id: string, label: string, sql: string) {
  try {
    await pool.query(sql)

    return {
      id,
      label,
      ok: true,
      detail: 'Ready'
    }
  } catch (error) {
    return {
      id,
      label,
      ok: false,
      detail: error instanceof Error ? error.message : 'Query failed.'
    }
  }
}

export async function getSchemaReadinessReport(pool: pg.Pool) {
  const checks = await Promise.all([
    runSchemaCheck(pool, 'tables', 'Tables + menu schema', 'select id, label, is_active from public.tables limit 1'),
    runSchemaCheck(
      pool,
      'guest_sessions',
      'Guest session schema',
      'select id, table_id, guest_name, guest_phone, status from public.table_sessions limit 1'
    ),
    runSchemaCheck(
      pool,
      'orders_archive',
      'Orders archive schema',
      'select id, table_id, session_id, out_check_id, status, archived_at from public.orders limit 1'
    ),
    runSchemaCheck(
      pool,
      'out_checks',
      'Out checks schema',
      'select id, customer_name, customer_phone, status, closed_at from public.out_checks limit 1'
    ),
    runSchemaCheck(
      pool,
      'staff_profiles',
      'Admin staff profile schema',
      'select user_id, role, display_name from public.staff_profiles limit 1'
    ),
    runSchemaCheck(
      pool,
      'service_requests',
      'Service request schema',
      'select id, session_id, table_id, request_type, status from public.service_requests limit 1'
    )
  ])

  return {
    ok: checks.every((check) => check.ok),
    checks
  }
}
