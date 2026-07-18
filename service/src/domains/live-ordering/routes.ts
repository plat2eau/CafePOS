import {
  createOrRefreshTableSessionRequestSchema,
  createTableServiceRequestSchema,
  placeTableOrderRequestSchema,
  restoreTableSessionRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import {
  createOrRefreshTableSession,
  createTableServiceRequest,
  getTableOrderingPageData,
  placeTableOrder,
  restoreTableSession
} from './repository.js'

type LiveOrderingRoutesOptions = {
  database: Database
  liveHub: LiveHub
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

    const result = await createOrRefreshTableSession(
      options.database.pool,
      tableId,
      parsed.data,
      request.id
    )

    if (result.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('table_session_changed')
      options.liveHub.broadcastTableSessionChanged({
        tableId,
        sessionId: result.sessionId
      })
    }

    return result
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

    const result = await createTableServiceRequest(
      options.database.pool,
      tableId,
      parsed.data,
      request.id
    )

    if (result.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('service_request_created')
      options.liveHub.broadcastTableSessionChanged({
        tableId,
        sessionId: parsed.data.currentSessionId ?? null
      })
    }

    return result
  })

  app.post('/orders/table', async (request, reply) => {
    const parsed = placeTableOrderRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid table order payload.'))
    }

    const result = await placeTableOrder(options.database.pool, parsed.data, request.id)

    if (result.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('table_order_placed')
      options.liveHub.broadcastTableOrdersChanged({
        tableId: parsed.data.tableId,
        sessionId: parsed.data.currentSessionId ?? null
      })
    }

    return result
  })
}
