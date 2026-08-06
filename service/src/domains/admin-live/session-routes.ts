import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  clearTableSession,
  invalidateAdminOverviewCache
} from './repository.js'
import { badRequest, sendMutation } from './route-helpers.js'

type AdminSessionRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerAdminSessionRoutes(
  app: FastifyInstance,
  options: AdminSessionRoutesOptions
) {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.delete(
    '/admin/tables/:tableId/session',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { tableId: string }
      const body = request.body as { sessionId?: string }

      if (!body.sessionId) {
        return badRequest(reply, 'Missing session id.')
      }

      const startedAt = performance.now()
      const result = sendMutation(
        reply,
        await clearTableSession(
          options.database.pool,
          request.cafe!,
          {
            tableId: params.tableId,
            sessionId: body.sessionId
          },
          request.id
        )
      )

      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - startedAt),
          ok: Boolean(result?.ok),
          requestId: request.id,
          route: '/admin/tables/:tableId/session',
          stage: 'repository'
        },
        'admin mutation timing'
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        options.liveHub.broadcastAdminOverviewChanged({
          cafeId: request.cafe!.cafeId,
          reason: 'table_session_cleared'
        })
        options.liveHub.broadcastTableSessionChanged({
          cafeId: request.cafe!.cafeId,
          tableId: params.tableId,
          sessionId: body.sessionId
        })
      }

      return result
    }
  )
}
