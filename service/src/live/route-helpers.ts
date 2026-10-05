import type { AdminAuthContext } from '@cafepos/backend-contract'
import type { FastifyBaseLogger, FastifyReply, FastifyRequest } from 'fastify'
import type { WebSocket } from 'ws'

import { getCafeResourceLimits } from '../domains/entitlements/resource-usage.js'
import { verifyAdminAccessToken } from '../domains/auth/repository.js'
import { setRequestLogContext } from '../infra/http/request-log-context.js'
import type { Database } from '../infra/postgres/pool.js'
import type { LiveHub } from './hub.js'
import type { LiveTicketStore } from './tickets.js'

type LiveLimitOptions = {
  database: Database
  hub: LiveHub
  tickets: LiveTicketStore
}

export async function canAccessTableLive(
  request: FastifyRequest,
  database: Database,
  input: { sessionId?: string; tableId: string }
): Promise<{ cafeId: string; ok: true } | { ok: false }> {
  const authorization = request.headers.authorization ?? ''
  const [scheme, token] = authorization.split(' ')

  if (scheme === 'Bearer' && token) {
    const admin = await verifyAdminAccessToken(database.pool, token, request.id)
    const cafeId = admin ? resolveLiveCafeId(admin.auth, request) : null

    if (!cafeId) {
      return { ok: false }
    }

    setRequestLogContext(request, {
      actorType: 'admin',
      cafeId,
      userId: admin?.auth.userId
    })
    const table = await database.pool.query(
      `
        select id
        from public.tables
        where cafe_id = $1
          and id = $2
          and is_active = true
        limit 1
      `,
      [cafeId, input.tableId]
    )

    return table.rows[0] ? { cafeId, ok: true } : { ok: false }
  }

  if (!input.sessionId) {
    return { ok: false }
  }

  const session = await database.pool.query(
    `
      select cafe_id
      from public.table_sessions
      where id = $1
        and table_id = $2
        and status = 'active'
      limit 1
    `,
    [input.sessionId, input.tableId]
  )

  const row = session.rows[0] as { cafe_id: string } | undefined

  if (row) {
    setRequestLogContext(request, {
      actorType: 'guest',
      cafeId: row.cafe_id
    })
  }

  return row ? { cafeId: row.cafe_id, ok: true } : { ok: false }
}

export function badRequest(reply: FastifyReply, message: string) {
  return reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export async function assertCanCreateLiveTicket(
  options: LiveLimitOptions,
  cafeId: string,
  reply: FastifyReply
): Promise<boolean> {
  const limits = await getCafeResourceLimits(options.database.pool, cafeId)
  const limit = limits?.active_live_session_limit ?? 80

  if (options.tickets.getActiveTicketCount(cafeId) >= limit) {
    limitExceeded(reply, 'This cafe has reached its live ticket limit. Please try again shortly.')
    return false
  }

  return true
}

export async function assertCanConnectLiveSocket(
  options: LiveLimitOptions,
  socket: WebSocket,
  cafeId: string,
  onAllowed: () => void,
  logger?: Pick<FastifyBaseLogger, 'error'>
): Promise<void> {
  try {
    const limits = await getCafeResourceLimits(options.database.pool, cafeId)
    if (socket.readyState !== 1) return
    const limit = limits?.websocket_connection_limit ?? 40

    if (options.hub.getCafeConnectionCount(cafeId) >= limit) {
      socket.close(1013, 'Cafe live connection limit reached.')
      return
    }

    onAllowed()
  } catch (error) {
    logger?.error({ err: error, cafeId }, 'Live websocket admission failed')
    if (socket.readyState === 1) {
      socket.close(1011, 'Live connection temporarily unavailable.')
    }
  }
}

function getHeaderValue(request: FastifyRequest, name: string) {
  const value = request.headers[name]

  return Array.isArray(value) ? value[0] : value
}

function resolveLiveCafeId(auth: AdminAuthContext, request: FastifyRequest) {
  const requestedCafeId = getHeaderValue(request, 'x-cafepos-cafe-id')?.trim()
  const selectedCafeId = requestedCafeId || auth.activeCafe?.id
  const membership = selectedCafeId
    ? (auth.memberships ?? []).find(
        (item) => item.cafe.id === selectedCafeId && item.status === 'active'
      )
    : null

  return membership?.cafe.id ?? null
}

function limitExceeded(reply: FastifyReply, message: string) {
  return reply.status(429).send({
    error: {
      code: 'request_error',
      message,
      requestId: reply.request.id
    }
  })
}
