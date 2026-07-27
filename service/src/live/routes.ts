import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { AdminAuthContext } from '@cafepos/backend-contract'

import type { Database } from '../infra/postgres/pool.js'
import { createRequireCafeContext } from '../infra/http/admin-auth.js'
import { verifyAdminAccessToken } from '../domains/auth/repository.js'
import type { LiveHub } from './hub.js'
import type { LiveTicketStore } from './tickets.js'

type LiveRoutesOptions = {
  database: Database
  hub: LiveHub
  tickets: LiveTicketStore
}

async function canAccessTableLive(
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
  return row ? { cafeId: row.cafe_id, ok: true } : { ok: false }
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

function badRequest(reply: FastifyReply, message: string) {
  return reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export async function registerLiveRoutes(
  app: FastifyInstance,
  options: LiveRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)

  app.post('/live/admin-ticket', { preHandler: requireCafeContext }, async (request) => {
    return {
      ok: true,
      ...options.tickets.createAdminTicket(request.cafe!.cafeId)
    }
  })

  app.post('/live/tables/:tableId/ticket', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const body = request.body as { sessionId?: string } | null
    const tableId = String(params.tableId ?? '').trim()

    if (!tableId) {
      return badRequest(reply, 'Missing table id.')
    }

    const access = await canAccessTableLive(request, options.database, {
      tableId,
      sessionId: body?.sessionId
    })

    if (!access.ok) {
      return reply.status(401).send({
        error: {
          code: 'unauthorized',
          message: 'Table session access is required.',
          requestId: request.id
        }
      })
    }

    return {
      ok: true,
      ...options.tickets.createTableTicket({
        cafeId: access.cafeId,
        tableId
      })
    }
  })

  app.get('/live/admin', { websocket: true }, (socket, request) => {
    const query = request.query as { ticket?: string }
    const ticket = query.ticket ? options.tickets.consumeTicket(query.ticket) : null

    if (ticket?.kind !== 'admin') {
      socket.close(1008, 'Invalid live ticket.')
      return
    }

    options.hub.addAdminClient(socket, ticket.cafeId)
  })

  app.get('/live/tables/:tableId', { websocket: true }, (socket, request) => {
    const params = request.params as { tableId?: string }
    const query = request.query as { ticket?: string }
    const ticket = query.ticket ? options.tickets.consumeTicket(query.ticket) : null
    const tableId = String(params.tableId ?? '').trim()

    if (ticket?.kind !== 'table' || ticket.tableId !== tableId) {
      socket.close(1008, 'Invalid live ticket.')
      return
    }

    options.hub.addTableClient(socket, {
      cafeId: ticket.cafeId,
      tableId
    })
  })
}
