import { transferToTabRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  closeOutCheck,
  getOutCheckReceipt,
  transferOutCheckToTab,
  transferTableSessionToTab
} from './repository.js'
import { broadcastTabsChanged, sendBadRequest, sendMutation } from './route-helpers.js'

type OutCheckRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerOutCheckRoutes(
  app: FastifyInstance,
  options: OutCheckRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.post(
    '/admin/tables/:tableId/session/:sessionId/transfer-to-tab',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { sessionId: string; tableId: string }
      const parsed = transferToTabRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid tab transfer payload.')

      const result = sendMutation(
        reply,
        await transferTableSessionToTab(
          options.database.pool,
          request.cafe!,
          {
            tableId: params.tableId,
            sessionId: params.sessionId,
            tabAccountId: parsed.data.tabAccountId
          },
          request.id
        )
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        broadcastTabsChanged(reply, 'table_session_transferred_to_tab', {
          cafeId: request.cafe!.cafeId,
          liveHub: options.liveHub
        })
        options.liveHub.broadcastTableSessionChanged({
          cafeId: request.cafe!.cafeId,
          tableId: params.tableId,
          sessionId: params.sessionId
        })
      }

      return result
    }
  )

  app.get(
    '/admin/out-checks/:outCheckId/receipt',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { outCheckId: string }
      return sendMutation(
        reply,
        await getOutCheckReceipt(options.database.pool, request.cafe!, params)
      )
    }
  )

  app.post(
    '/admin/out-checks/:outCheckId/close',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { outCheckId: string }
      const result = sendMutation(
        reply,
        await closeOutCheck(options.database.pool, request.cafe!, params, request.id)
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        broadcastTabsChanged(reply, 'out_check_closed', {
          cafeId: request.cafe!.cafeId,
          liveHub: options.liveHub
        })
      }

      return result
    }
  )

  app.post(
    '/admin/out-checks/:outCheckId/transfer-to-tab',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { outCheckId: string }
      const parsed = transferToTabRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid tab transfer payload.')

      const result = sendMutation(
        reply,
        await transferOutCheckToTab(
          options.database.pool,
          request.cafe!,
          {
            outCheckId: params.outCheckId,
            tabAccountId: parsed.data.tabAccountId
          },
          request.id
        )
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        broadcastTabsChanged(reply, 'out_check_transferred_to_tab', {
          cafeId: request.cafe!.cafeId,
          liveHub: options.liveHub
        })
      }

      return result
    }
  )
}
