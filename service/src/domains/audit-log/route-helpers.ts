import type { FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { writeAuditEvent, type AuditActorType } from './repository.js'

type AuditRouteEvent = {
  action: string
  actorType?: AuditActorType
  entityId?: string | null
  entityType: string
  metadata?: Record<string, unknown>
  summary: string
}

export async function writeAdminAuditEvent(
  database: Database,
  request: FastifyRequest,
  event: AuditRouteEvent
) {
  await writeAuditEvent(database.pool, {
    action: event.action,
    actorType: event.actorType ?? 'admin',
    actorUserId: event.actorType === 'support' ? null : request.cafe?.userId,
    cafeId: request.cafe?.cafeId,
    entityId: event.entityId,
    entityType: event.entityType,
    metadata: event.metadata,
    summary: event.summary
  })
}

export async function writeSupportAuditEvent(
  database: Database,
  request: FastifyRequest,
  event: AuditRouteEvent & { cafeId: string }
) {
  await writeAuditEvent(database.pool, {
    action: event.action,
    actorType: 'support',
    cafeId: event.cafeId,
    entityId: event.entityId,
    entityType: event.entityType,
    metadata: {
      requestId: request.id,
      ...event.metadata
    },
    summary: event.summary
  })
}
