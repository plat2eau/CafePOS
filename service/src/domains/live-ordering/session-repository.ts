import type {
  CreateOrRefreshTableSessionRequest,
  CreateOrRefreshTableSessionResponse,
  CreateTableServiceRequest,
  CreateTableServiceRequestResponse,
  RestoreTableSessionResponse,
  TableOrderingPageData
} from '@cafepos/backend-contract'
import type pg from 'pg'

export type GuestTenantScope = {
  cafeId: string
}

type ActiveSessionRow = {
  id: string
  guest_name: string
  guest_phone: string | null
  last_active_at?: Date
  session_pin: string
  status: string
}

type TableSessionLookupRow = {
  id: string
  is_active: boolean
  session_id: string | null
  session_pin: string | null
}

function generateSessionPin(): string {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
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

export async function createOrRefreshTableSession(
  pool: pg.Pool,
  scope: GuestTenantScope,
  tableId: string,
  input: CreateOrRefreshTableSessionRequest,
  traceId?: string
): Promise<CreateOrRefreshTableSessionResponse> {
  const lookupResult = await timedQuery(
    traceId,
    'createOrRefreshTableSession select table with active session',
    pool.query<TableSessionLookupRow>(
      `
        select
          tables.id,
          tables.is_active,
          table_sessions.id as session_id,
          table_sessions.session_pin
        from public.tables
        left join public.table_sessions on table_sessions.cafe_id = tables.cafe_id
          and table_sessions.table_id = tables.id
          and table_sessions.status = 'active'
        where tables.cafe_id = $1
          and tables.id = $2
        limit 1
      `,
      [scope.cafeId, tableId]
    )
  )
  const table = lookupResult.rows[0]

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

  const existingSession = table.session_id
    ? {
        id: table.session_id,
        session_pin: table.session_pin
      }
    : null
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
      ? await timedQuery(
          traceId,
          'createOrRefreshTableSession update current session',
          pool.query<{ id: string }>(
            `
              update public.table_sessions
              set guest_name = $1,
                  guest_phone = $2,
                  last_active_at = now()
              where cafe_id = $3
                and id = $4
              returning id
            `,
            [input.orderIdentity.name, input.orderIdentity.phone, scope.cafeId, existingSession.id]
          )
        )
      : await timedQuery(
          traceId,
          'createOrRefreshTableSession touch verified session',
          pool.query<{ id: string }>(
            `
              update public.table_sessions
              set last_active_at = now()
              where cafe_id = $1
                and id = $2
              returning id
            `,
            [scope.cafeId, existingSession.id]
          )
        )

    return {
      ok: true,
      sessionId: updateResult.rows[0].id,
      outcome: isCurrentGuestSession ? 'refreshed_current' : 'verified_existing'
    }
  }

  const insertResult = await timedQuery(
    traceId,
    'createOrRefreshTableSession insert session',
    pool.query<{ id: string }>(
      `
        insert into public.table_sessions (
          cafe_id,
          table_id,
          guest_name,
          guest_phone,
          session_pin,
          last_active_at
        )
        values ($1, $2, $3, $4, $5, now())
        returning id
      `,
      [scope.cafeId, tableId, input.orderIdentity.name, input.orderIdentity.phone, generateSessionPin()]
    )
  )

  return {
    ok: true,
    sessionId: insertResult.rows[0].id,
    outcome: 'created'
  }
}

export async function restoreTableSession(
  pool: pg.Pool,
  scope: GuestTenantScope,
  tableId: string,
  sessionId: string
): Promise<RestoreTableSessionResponse> {
  const result = await pool.query<ActiveSessionRow>(
    `
      select id, guest_name, guest_phone, session_pin, status
      from public.table_sessions
      where cafe_id = $1
        and id = $2
        and table_id = $3
        and status = 'active'
      limit 1
    `,
    [scope.cafeId, sessionId, tableId]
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
  scope: GuestTenantScope,
  tableId: string,
  input: CreateTableServiceRequest,
  traceId?: string
): Promise<CreateTableServiceRequestResponse> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before requesting help.'
    }
  }

  const result = await timedQuery(
    traceId,
    'createTableServiceRequest insert request and touch session',
    pool.query<{ request_id: string | null; session_id: string | null }>(
      `
        with active_session as (
          select id
          from public.table_sessions
          where cafe_id = $1
            and id = $2
            and table_id = $3
            and status = 'active'
          limit 1
        ),
        inserted_request as (
          insert into public.service_requests (
            cafe_id,
            session_id,
            table_id,
            request_type,
            note
          )
          select $1, id, $3, $4, $5
          from active_session
          returning id
        ),
        touched_session as (
          update public.table_sessions
          set last_active_at = now()
          where cafe_id = $1
            and id in (select id from active_session)
          returning id
        )
        select
          (select id from active_session limit 1) as session_id,
          (select id from inserted_request limit 1) as request_id
      `,
      [scope.cafeId, input.currentSessionId, tableId, input.requestType, input.note || null]
    )
  )
  const row = result.rows[0]

  if (!row?.session_id || !row.request_id) {
    return {
      ok: false,
      message: 'Your session is no longer active. Please refresh and try again.'
    }
  }

  return {
    ok: true
  }
}

export async function getTableOrderingPageData(
  pool: pg.Pool,
  scope: GuestTenantScope,
  input: {
    currentSessionId?: string
    isAdminPreview: boolean
    tableId: string
  }
): Promise<TableOrderingPageData> {
  const [tableResult, activeSessionResult, categoriesResult, itemsResult, receiptSettingsResult] =
    await Promise.all([
      pool.query(
        'select id, label, is_active from public.tables where cafe_id = $1 and id = $2 limit 1',
        [scope.cafeId, input.tableId]
      ),
      pool.query(
        `
          select id, guest_name, guest_phone, last_active_at, session_pin, status
          from public.table_sessions
          where cafe_id = $1
            and table_id = $2
            and status = 'active'
          limit 1
        `,
        [scope.cafeId, input.tableId]
      ),
      pool.query(
        `
          select id, name, sort_order, created_at
          from public.menu_categories
          where cafe_id = $1
          order by sort_order asc
        `,
        [scope.cafeId]
      ),
      pool.query(
        `
          select
            id,
            category_id,
            name,
            description,
            diet_type,
            image_url,
            price_cents,
            half_price_cents,
            full_price_cents,
            is_available,
            sort_order,
            created_at,
            updated_at
          from public.menu_items
          where cafe_id = $1
            and is_available = true
          order by sort_order asc
        `,
        [scope.cafeId]
      ),
      pool.query(
        `
          select
            cafes.name,
            cafe_settings.address,
            cafe_settings.phone,
            cafe_settings.logo_url as "logoUrl",
            cafe_settings.logo_light_url as "logoLightUrl",
            cafe_settings.logo_dark_url as "logoDarkUrl",
            coalesce(cafe_settings.light_color_scheme, 'cafepos-house') as "lightColorScheme",
            coalesce(cafe_settings.dark_color_scheme, 'cafepos-house') as "darkColorScheme",
            cafe_settings.receipt_header as "receiptHeader",
            cafe_settings.receipt_footer as "receiptFooter",
            cafe_settings.upi_id as "upiId",
            cafe_settings.tax_percentage::float as "taxPercentage",
            cafe_settings.service_charge_percentage::float as "serviceChargePercentage",
            cafe_settings.tax_registration_label as "taxRegistrationLabel",
            cafe_settings.tax_registration_number as "taxRegistrationNumber"
          from public.cafes
          left join public.cafe_settings on cafe_settings.cafe_id = cafes.id
          where cafes.id = $1
          limit 1
        `,
        [scope.cafeId]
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
          left join public.order_items on order_items.cafe_id = orders.cafe_id
            and order_items.order_id = orders.id
          where orders.cafe_id = $1
            and orders.table_id = $2
            and orders.session_id = $3
          group by orders.id
          order by orders.created_at desc
        `,
        [scope.cafeId, input.tableId, accessibleSessionId]
      )
    : null

  return {
    table,
    activeSession,
    categories: categoriesResult.rows,
    items: itemsResult.rows,
    receiptSettings: receiptSettingsResult.rows[0] ?? null,
    orders: ordersResult?.rows ?? null,
    ordersErrorMessage: null,
    accessibleSessionId,
    hasError: false
  }
}
