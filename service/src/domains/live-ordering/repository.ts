import type {
  CreateOrRefreshTableSessionRequest,
  CreateOrRefreshTableSessionResponse,
  CreateTableServiceRequest,
  CreateTableServiceRequestResponse,
  PlaceTableOrderRequest,
  PlaceTableOrderResponse,
  RestoreTableSessionResponse,
  TableOrderIdentity,
  TableOrderingPageData
} from '@cafepos/backend-contract'
import type pg from 'pg'

type TableRow = {
  id: string
  is_active: boolean
  label?: string
}

type ActiveSessionRow = {
  id: string
  guest_name: string
  guest_phone: string | null
  last_active_at?: Date
  session_pin: string
  status: string
}

type MenuItemRow = {
  id: string
  name: string
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  is_available: boolean
}

function generateSessionPin(): string {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

function getValidatedOrderIdentity(name: string, phone: string | null): TableOrderIdentity | null {
  const normalizedName = name.trim()
  const normalizedPhone = (phone ?? '').replace(/\D/g, '')

  if (!normalizedName || !/^\d{10}$/.test(normalizedPhone)) {
    return null
  }

  return {
    name: normalizedName,
    phone: normalizedPhone
  }
}

export async function createOrRefreshTableSession(
  pool: pg.Pool,
  tableId: string,
  input: CreateOrRefreshTableSessionRequest
): Promise<CreateOrRefreshTableSessionResponse> {
  const tableResult = await pool.query<TableRow>(
    'select id, is_active from public.tables where id = $1 limit 1',
    [tableId]
  )
  const table = tableResult.rows[0]

  if (!table) {
    return {
      ok: false,
      message: 'This table does not exist in the database yet.'
    }
  }

  if (!table.is_active) {
    return {
      ok: false,
      message: 'This table is inactive right now.'
    }
  }

  const sessionResult = await pool.query<Pick<ActiveSessionRow, 'id' | 'session_pin'>>(
    `
      select id, session_pin
      from public.table_sessions
      where table_id = $1
        and status = 'active'
      limit 1
    `,
    [tableId]
  )
  const existingSession = sessionResult.rows[0]
  const isCurrentGuestSession = existingSession?.id === input.currentSessionId

  if (existingSession && !isCurrentGuestSession) {
    if (!input.providedPin) {
      return {
        ok: false,
        message: 'Enter the 4-digit session PIN to open this table.'
      }
    }

    if (input.providedPin !== existingSession.session_pin) {
      return {
        ok: false,
        message: 'That PIN is incorrect for this table.'
      }
    }
  }

  if (existingSession) {
    const updateResult = isCurrentGuestSession
      ? await pool.query<{ id: string }>(
          `
            update public.table_sessions
            set guest_name = $1,
                guest_phone = $2,
                last_active_at = now()
            where id = $3
            returning id
          `,
          [input.orderIdentity.name, input.orderIdentity.phone, existingSession.id]
        )
      : await pool.query<{ id: string }>(
          `
            update public.table_sessions
            set last_active_at = now()
            where id = $1
            returning id
          `,
          [existingSession.id]
        )

    return {
      ok: true,
      sessionId: updateResult.rows[0].id,
      outcome: isCurrentGuestSession ? 'refreshed_current' : 'verified_existing'
    }
  }

  const insertResult = await pool.query<{ id: string }>(
    `
      insert into public.table_sessions (
        table_id,
        guest_name,
        guest_phone,
        session_pin,
        last_active_at
      )
      values ($1, $2, $3, $4, now())
      returning id
    `,
    [tableId, input.orderIdentity.name, input.orderIdentity.phone, generateSessionPin()]
  )

  return {
    ok: true,
    sessionId: insertResult.rows[0].id,
    outcome: 'created'
  }
}

export async function restoreTableSession(
  pool: pg.Pool,
  tableId: string,
  sessionId: string
): Promise<RestoreTableSessionResponse> {
  const result = await pool.query<ActiveSessionRow>(
    `
      select id, guest_name, guest_phone, session_pin, status
      from public.table_sessions
      where id = $1
        and table_id = $2
        and status = 'active'
      limit 1
    `,
    [sessionId, tableId]
  )
  const session = result.rows[0]

  if (!session) {
    return {
      ok: false,
      error: {
        code: 'not_found',
        message: 'That table session is no longer active.',
        requestId: 'service'
      }
    }
  }

  return {
    ok: true,
    session: {
      id: session.id,
      guest_name: session.guest_name,
      guest_phone: session.guest_phone
    }
  }
}

export async function createTableServiceRequest(
  pool: pg.Pool,
  tableId: string,
  input: CreateTableServiceRequest
): Promise<CreateTableServiceRequestResponse> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before requesting help.'
    }
  }

  const sessionResult = await pool.query<{ id: string }>(
    `
      select id
      from public.table_sessions
      where id = $1
        and table_id = $2
        and status = 'active'
      limit 1
    `,
    [input.currentSessionId, tableId]
  )
  const session = sessionResult.rows[0]

  if (!session) {
    return {
      ok: false,
      message: 'Your session is no longer active. Please refresh and try again.'
    }
  }

  await pool.query(
    `
      insert into public.service_requests (
        session_id,
        table_id,
        request_type,
        note
      )
      values ($1, $2, $3, $4)
    `,
    [session.id, tableId, input.requestType, input.note || null]
  )

  await pool.query('update public.table_sessions set last_active_at = now() where id = $1', [
    session.id
  ])

  return {
    ok: true
  }
}

export async function placeTableOrder(
  pool: pg.Pool,
  input: PlaceTableOrderRequest
): Promise<PlaceTableOrderResponse> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before placing an order.'
    }
  }

  const client = await pool.connect()

  try {
    await client.query('begin')

    const sessionResult = await client.query<{
      id: string
      guest_name: string
      guest_phone: string | null
    }>(
      `
        select id, guest_name, guest_phone
        from public.table_sessions
        where id = $1
          and table_id = $2
          and status = 'active'
        limit 1
      `,
      [input.currentSessionId, input.tableId]
    )
    const session = sessionResult.rows[0]

    if (!session) {
      await client.query('rollback')
      return {
        ok: false,
        message: 'Your session is no longer active. Please refresh your session and try again.'
      }
    }

    const orderIdentity =
      input.storedIdentity ?? getValidatedOrderIdentity(session.guest_name, session.guest_phone)

    if (!orderIdentity) {
      await client.query('rollback')
      return {
        ok: false,
        message: 'Your order identity is missing. Reopen the table and try again.'
      }
    }

    const uniqueItemIds = Array.from(new Set(input.requestedItems.map((item) => item.itemId)))
    const menuResult = await client.query<MenuItemRow>(
      `
        select id, name, price_cents, half_price_cents, full_price_cents, is_available
        from public.menu_items
        where id = any($1::text[])
      `,
      [uniqueItemIds]
    )
    const menuItemMap = new Map(menuResult.rows.map((item) => [item.id, item]))
    let totalCents = 0
    const normalizedItems = input.requestedItems.map((requestedItem) => {
      const menuItem = menuItemMap.get(requestedItem.itemId)

      if (!menuItem || !menuItem.is_available) {
        throw new Error(`Invalid or unavailable item: ${requestedItem.itemId}`)
      }

      const portionEnabled =
        (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
      let portion = requestedItem.portion

      if (portion && !portionEnabled) {
        throw new Error(`Portion selection is not available for item: ${requestedItem.itemId}`)
      }

      if (!portion && portionEnabled) {
        portion = 'full'
      }

      const unitPriceCents =
        portion === 'half'
          ? menuItem.half_price_cents
          : portion === 'full'
            ? menuItem.full_price_cents
            : menuItem.price_cents

      if (typeof unitPriceCents !== 'number' || unitPriceCents < 0) {
        throw new Error(`Invalid unit price for item: ${requestedItem.itemId}`)
      }

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents

      return {
        menuItemId: menuItem.id,
        portion,
        itemName: portion
          ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})`
          : menuItem.name,
        unitPriceCents,
        quantity: requestedItem.quantity,
        lineTotalCents
      }
    })

    if (normalizedItems.length === 0) {
      await client.query('rollback')
      return {
        ok: false,
        message: 'Add at least one valid item to place an order.'
      }
    }

    const orderResult = await client.query<{ id: string }>(
      `
        insert into public.orders (
          session_id,
          table_id,
          ordered_by_name,
          ordered_by_phone,
          note,
          total_cents
        )
        values ($1, $2, $3, $4, $5, $6)
        returning id
      `,
      [
        session.id,
        input.tableId,
        orderIdentity.name,
        orderIdentity.phone,
        input.note || null,
        totalCents
      ]
    )
    const orderId = orderResult.rows[0].id

    for (const item of normalizedItems) {
      await client.query(
        `
          insert into public.order_items (
            order_id,
            menu_item_id,
            portion,
            item_name,
            unit_price_cents,
            quantity,
            line_total_cents
          )
          values ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
          orderId,
          item.menuItemId,
          item.portion,
          item.itemName,
          item.unitPriceCents,
          item.quantity,
          item.lineTotalCents
        ]
      )
    }

    await client.query('update public.table_sessions set last_active_at = now() where id = $1', [
      session.id
    ])
    await client.query('commit')

    return {
      ok: true,
      orderId,
      orderIdentity
    }
  } catch {
    await client.query('rollback')
    return {
      ok: false,
      message: 'One or more selected items are unavailable.'
    }
  } finally {
    client.release()
  }
}

export async function getTableOrderingPageData(
  pool: pg.Pool,
  input: {
    currentSessionId?: string
    isAdminPreview: boolean
    tableId: string
  }
): Promise<TableOrderingPageData> {
  const [tableResult, activeSessionResult, categoriesResult, itemsResult] = await Promise.all([
    pool.query('select id, label, is_active from public.tables where id = $1 limit 1', [
      input.tableId
    ]),
    pool.query(
      `
        select id, guest_name, guest_phone, last_active_at, session_pin, status
        from public.table_sessions
        where table_id = $1
          and status = 'active'
        limit 1
      `,
      [input.tableId]
    ),
    pool.query('select id, name, sort_order, created_at from public.menu_categories order by sort_order asc'),
    pool.query(
      `
        select
          id,
          category_id,
          name,
          description,
          price_cents,
          half_price_cents,
          full_price_cents,
          is_available,
          sort_order,
          created_at,
          updated_at
        from public.menu_items
        where is_available = true
        order by sort_order asc
      `
    )
  ])
  const table = tableResult.rows[0] ?? null
  const activeSession = activeSessionResult.rows[0] ?? null
  const accessibleSessionId =
    input.currentSessionId ?? (input.isAdminPreview ? activeSession?.id ?? null : null)
  const ordersResult = accessibleSessionId
    ? await pool.query(
        `
          select
            orders.id,
            orders.created_at,
            orders.status,
            orders.note,
            orders.total_cents,
            orders.ordered_by_name,
            orders.ordered_by_phone,
            coalesce(
              json_agg(
                json_build_object(
                  'item_name', order_items.item_name,
                  'quantity', order_items.quantity,
                  'line_total_cents', order_items.line_total_cents
                )
                order by order_items.created_at asc
              ) filter (where order_items.id is not null),
              '[]'::json
            ) as order_items
          from public.orders
          left join public.order_items on order_items.order_id = orders.id
          where orders.table_id = $1
            and orders.session_id = $2
          group by orders.id
          order by orders.created_at desc
        `,
        [input.tableId, accessibleSessionId]
      )
    : null

  return {
    table,
    activeSession,
    categories: categoriesResult.rows,
    items: itemsResult.rows,
    orders: ordersResult?.rows ?? null,
    ordersErrorMessage: null,
    accessibleSessionId,
    hasError: false
  }
}
