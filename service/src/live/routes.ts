import type { FastifyInstance } from 'fastify'

import type { Database } from '../infra/postgres/pool.js'
import { createRequireCafeContext } from '../infra/http/admin-auth.js'
import type { LiveHub } from './hub.js'
import {
  assertCanConnectLiveSocket,
  assertCanCreateLiveTicket,
  badRequest,
  canAccessTableLive
} from './route-helpers.js'
import type { LiveTicketStore } from './tickets.js'

type LiveRoutesOptions = {
  database: Database
  hub: LiveHub
  tickets: LiveTicketStore
}

export async function registerLiveRoutes(
  app: FastifyInstance,
  options: LiveRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)

  app.post('/live/admin-ticket', { preHandler: requireCafeContext }, async (request, reply) => {
    if (!(await assertCanCreateLiveTicket(options, request.cafe!.cafeId, reply))) {
      return undefined
    }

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

    if (!(await assertCanCreateLiveTicket(options, access.cafeId, reply))) {
      return undefined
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

    return assertCanConnectLiveSocket(options, socket, ticket.cafeId, () => {
      options.hub.addAdminClient(socket, ticket.cafeId)
    }, request.log)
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

    return assertCanConnectLiveSocket(options, socket, ticket.cafeId, () => {
      options.hub.addTableClient(socket, {
        cafeId: ticket.cafeId,
        tableId
      })
    }, request.log)
  })
}
