import type { AdminAuthContext } from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { verifyAdminAccessToken } from '../../domains/auth/repository.js'
import type { Database } from '../postgres/pool.js'

declare module 'fastify' {
  interface FastifyRequest {
    admin: AdminAuthContext | null
  }
}

function unauthorized(reply: FastifyReply, message: string) {
  return reply.status(401).send({
    error: {
      code: 'unauthorized',
      message,
      requestId: reply.request.id
    }
  })
}

export function createRequireAdmin(database: Database) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const startedAt = performance.now()
    const authorization = request.headers.authorization ?? ''
    const [scheme, token] = authorization.split(' ')

    request.admin = null

    if (scheme !== 'Bearer' || !token) {
      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - startedAt),
          requestId: request.id,
          route: request.url,
          status: 'missing_token'
        },
        'admin auth timing'
      )
      return unauthorized(reply, 'Admin session is required.')
    }

    const result = await verifyAdminAccessToken(database.pool, token, request.id)

    if (!result) {
      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - startedAt),
          requestId: request.id,
          route: request.url,
          status: 'invalid_token'
        },
        'admin auth timing'
      )
      return unauthorized(reply, 'Admin session is invalid or expired.')
    }

    request.admin = result.auth
    request.log.debug(
      {
        elapsedMs: Math.round(performance.now() - startedAt),
        requestId: request.id,
        route: request.url,
        status: 'ok'
      },
      'admin auth timing'
    )
  }
}
