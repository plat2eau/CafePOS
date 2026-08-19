import {
  createOrRefreshTableSessionRequestSchema,
  createTableServiceRequestSchema,
  restoreTableSessionRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import {
  badRequest,
  broadcastGuestWorkflowChanged,
  getTableId,
  resolveGuestTenantScope
} from './route-context.js'
import {
  assertCafeCanMutate,
  assertCafeCanOpenTableServiceSession
} from '../entitlements/service.js'
import { assertTenantHttpRateLimit } from '../entitlements/rate-limit.js'
import {
  createOrRefreshTableSession,
  createTableServiceRequest,
  getTableOrderingPageData,
  restoreTableSession
} from './session-repository.js'

type GuestSessionRoutesOptions = {
  database: Database
  liveHub: LiveHub
}
export async function registerGuestSessionRoutes(
  app: FastifyInstance,
  options: GuestSessionRoutesOptions
): Promise<void> {
  const orderingPage = createOrderingPageHandler(options)
  const sessionCreate = createSessionCreateHandler(options)
  const sessionRestore = createSessionRestoreHandler(options)
  const serviceRequest = createServiceRequestHandler(options)

  app.get('/c/:cafeSlug/tables/:tableId/ordering-page', orderingPage)
  app.post('/c/:cafeSlug/tables/:tableId/sessions', sessionCreate)
  app.post('/c/:cafeSlug/tables/:tableId/sessions/restore', sessionRestore)
  app.post('/c/:cafeSlug/tables/:tableId/service-requests', serviceRequest)
}
function createOrderingPageHandler(options: GuestSessionRoutesOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as {
      currentSessionId?: string
      isAdminPreview?: string
    }
    const tableId = getTableId(request)
    const scope = await resolveGuestTenantScope(options.database, request, reply)

    if (!tableId) {
      return reply.status(400).send(badRequest(request.id, 'Missing table id.'))
    }
    return scope
      ? getTableOrderingPageData(options.database.pool, scope, {
          tableId,
          currentSessionId: query.currentSessionId,
          isAdminPreview: query.isAdminPreview === 'true'
        })
      : undefined
  }
}
function createSessionCreateHandler(options: GuestSessionRoutesOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const tableId = getTableId(request)
    const parsed = createOrRefreshTableSessionRequestSchema.safeParse(request.body)
    const scope = await resolveGuestTenantScope(options.database, request, reply)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid table session payload.'))
    }
    if (!scope) {
      return undefined
    }
    const rateLimitMessage = assertTenantHttpRateLimit(scope)

    if (rateLimitMessage) {
      return reply.status(429).send({
        error: {
          code: 'request_error',
          message: rateLimitMessage,
          requestId: request.id
        }
      })
    }
    const blockedMessage = await assertCafeCanMutate(options.database.pool, scope)

    if (blockedMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: blockedMessage,
          requestId: request.id
        }
      })
    }
    const limitMessage = await assertCafeCanOpenTableServiceSession(
      options.database.pool,
      scope,
      tableId
    )

    if (limitMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: limitMessage,
          requestId: request.id
        }
      })
    }
    const result = await createOrRefreshTableSession(
      options.database.pool,
      scope,
      tableId,
      parsed.data,
      request.id
    )

    if (result.ok) {
      broadcastGuestWorkflowChanged(options.liveHub, {
        cafeId: scope.cafeId,
        reason: 'table_session_changed',
        sessionId: result.sessionId,
        tableId
      })
    }
    return result
  }
}
function createSessionRestoreHandler(options: GuestSessionRoutesOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const tableId = getTableId(request)
    const parsed = restoreTableSessionRequestSchema.safeParse(request.body)
    const scope = await resolveGuestTenantScope(options.database, request, reply)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid restore payload.'))
    }
    if (!scope) {
      return undefined
    }
    const result = await restoreTableSession(
      options.database.pool,
      scope,
      tableId,
      parsed.data.sessionId
    )

    if (!result.ok) {
      result.error.requestId = request.id
      return reply.status(404).send(result)
    }
    return result
  }
}
function createServiceRequestHandler(options: GuestSessionRoutesOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const tableId = getTableId(request)
    const parsed = createTableServiceRequestSchema.safeParse(request.body)
    const scope = await resolveGuestTenantScope(options.database, request, reply)

    if (!tableId || !parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid service request payload.'))
    }
    if (!scope) {
      return undefined
    }
    const rateLimitMessage = assertTenantHttpRateLimit(scope)

    if (rateLimitMessage) {
      return reply.status(429).send({
        error: {
          code: 'request_error',
          message: rateLimitMessage,
          requestId: request.id
        }
      })
    }
    const blockedMessage = await assertCafeCanMutate(options.database.pool, scope)

    if (blockedMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: blockedMessage,
          requestId: request.id
        }
      })
    }
    const result = await createTableServiceRequest(
      options.database.pool,
      scope,
      tableId,
      parsed.data,
      request.id
    )

    if (result.ok) {
      broadcastGuestWorkflowChanged(options.liveHub, {
        cafeId: scope.cafeId,
        reason: 'service_request_created',
        sessionId: parsed.data.currentSessionId ?? null,
        tableId
      })
    }
    return result
  }
}
