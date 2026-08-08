import type { FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { setRequestLogContext } from '../../infra/http/request-log-context.js'
import type { LiveHub } from '../../live/hub.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import { findCafeTenantBySlug } from '../tenancy/repository.js'
import type { GuestTenantScope } from './session-repository.js'

export function badRequest(requestId: string, message: string) {
  return {
    error: {
      code: 'bad_request',
      message,
      requestId
    }
  }
}

export function getTableId(request: FastifyRequest): string {
  const params = request.params as { tableId?: string }

  return String(params.tableId ?? '').trim()
}

export async function resolveGuestTenantScope(
  database: Database,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<GuestTenantScope | null> {
  const params = request.params as { cafeSlug?: string }
  const query = request.query as { cafeSlug?: string }
  const cafeSlug = (params.cafeSlug ?? query.cafeSlug)?.trim()

  if (!cafeSlug) {
    reply.status(400).send({
      error: {
        code: 'bad_request',
        message: 'Cafe slug is required.',
        requestId: request.id
      }
    })
    return null
  }

  const cafe = await findCafeTenantBySlug(database.pool, cafeSlug)

  if (!cafe) {
    reply.status(404).send({
      error: {
        code: 'not_found',
        message: 'Cafe was not found.',
        requestId: request.id
      }
    })
    return null
  }

  setRequestLogContext(request, {
    actorType: 'guest',
    cafeId: cafe.id
  })
  return { cafeId: cafe.id }
}

export function broadcastGuestWorkflowChanged(
  liveHub: LiveHub,
  input: {
    cafeId: string
    reason: 'service_request_created' | 'table_session_changed'
    sessionId: string | null
    tableId: string
  }
) {
  invalidateAdminOverviewCache({ cafeId: input.cafeId })
  liveHub.broadcastAdminOverviewChanged({
    cafeId: input.cafeId,
    reason: input.reason
  })
  liveHub.broadcastTableSessionChanged({
    cafeId: input.cafeId,
    tableId: input.tableId,
    sessionId: input.sessionId
  })
}
