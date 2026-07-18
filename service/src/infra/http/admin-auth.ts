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
    const authorization = request.headers.authorization ?? ''
    const [scheme, token] = authorization.split(' ')

    request.admin = null

    if (scheme !== 'Bearer' || !token) {
      return unauthorized(reply, 'Admin session is required.')
    }

    const result = await verifyAdminAccessToken(database.pool, token)

    if (!result) {
      return unauthorized(reply, 'Admin session is invalid or expired.')
    }

    request.admin = result.auth
  }
}
