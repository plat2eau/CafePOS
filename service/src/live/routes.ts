import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../infra/postgres/pool.js'
import { createRequireAdmin } from '../infra/http/admin-auth.js'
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
) {
  const authorization = request.headers.authorization ?? ''
  const [scheme, token] = authorization.split(' ')

  if (scheme === 'Bearer' && token) {
    const admin = await verifyAdminAccessToken(database.pool, token, request.id)
    if (admin) return true
  }

  if (!input.sessionId) {
    return false
  }

  const session = await database.pool.query(
    `
      select id
      from public.table_sessions
      where id = $1
        and table_id = $2
        and status = 'active'
      limit 1
    `,
    [input.sessionId, input.tableId]
  )

  return Boolean(session.rows[0])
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
  const requireAdmin = createRequireAdmin(options.database)

  app.post('/live/admin-ticket', { preHandler: requireAdmin }, async () => {
    return {
      ok: true,
      ...options.tickets.createAdminTicket()
    }
  })

  app.post('/live/tables/:tableId/ticket', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const body = request.body as { sessionId?: string } | null
    const tableId = String(params.tableId ?? '').trim()

    if (!tableId) {
      return badRequest(reply, 'Missing table id.')
    }

    if (
      !(await canAccessTableLive(request, options.database, {
        tableId,
        sessionId: body?.sessionId
      }))
    ) {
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
      ...options.tickets.createTableTicket(tableId)
    }
  })

  app.get('/live/admin', { websocket: true }, (socket, request) => {
    const query = request.query as { ticket?: string }
    const ticket = query.ticket ? options.tickets.consumeTicket(query.ticket) : null

    if (ticket?.kind !== 'admin') {
      socket.close(1008, 'Invalid live ticket.')
      return
    }

    options.hub.addAdminClient(socket)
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

    options.hub.addTableClient(socket, tableId)
  })
}
