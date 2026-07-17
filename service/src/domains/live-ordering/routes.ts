import {
  createOrRefreshTableSessionRequestSchema,
  createTableServiceRequestSchema,
  placeTableOrderRequestSchema,
  restoreTableSessionRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import {
  createOrRefreshTableSession,
  createTableServiceRequest,
  getTableOrderingPageData,
  placeTableOrder,
  restoreTableSession
} from './repository.js'

type LiveOrderingRoutesOptions = {
  database: Database
}

function badRequest(requestId: string, message: string) {
  return {
    error: {
      code: 'bad_request',
      message,
      requestId
    }
  }
}

export async function registerLiveOrderingRoutes(
  app: FastifyInstance,
  options: LiveOrderingRoutesOptions
): Promise<void> {
  app.get('/tables/:tableId/ordering-page', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const query = request.query as {
      currentSessionId?: string
      isAdminPreview?: string
    }
    const tableId = String(params.tableId ?? '').trim()

    if (!tableId) {
      return reply.status(400).send(badRequest(request.id, 'Missing table id.'))
    }

    return getTableOrderingPageData(options.database.pool, {
      tableId,
      currentSessionId: query.currentSessionId,
      isAdminPreview: query.isAdminPreview === 'true'
    })
  })

  app.post('/tables/:tableId/sessions', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const tableId = String(params.tableId ?? '').trim()
    const parsed = createOrRefreshTableSessionRequestSchema.safeParse(request.body)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid table session payload.'))
    }

    return createOrRefreshTableSession(options.database.pool, tableId, parsed.data)
  })

  app.post('/tables/:tableId/sessions/restore', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const tableId = String(params.tableId ?? '').trim()
    const parsed = restoreTableSessionRequestSchema.safeParse(request.body)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid restore payload.'))
    }

    const result = await restoreTableSession(options.database.pool, tableId, parsed.data.sessionId)

    if (!result.ok) {
      result.error.requestId = request.id
      return reply.status(404).send(result)
    }

    return result
  })

  app.post('/tables/:tableId/service-requests', async (request, reply) => {
    const params = request.params as { tableId?: string }
    const tableId = String(params.tableId ?? '').trim()
    const parsed = createTableServiceRequestSchema.safeParse(request.body)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid service request payload.'))
    }

    return createTableServiceRequest(options.database.pool, tableId, parsed.data)
  })

  app.post('/orders/table', async (request, reply) => {
    const parsed = placeTableOrderRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid table order payload.'))
    }

    return placeTableOrder(options.database.pool, parsed.data)
  })
}
