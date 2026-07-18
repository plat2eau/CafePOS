import {
  adminLoginRequestSchema,
  adminLogoutRequestSchema,
  adminRefreshSessionRequestSchema,
  adminVerifySessionRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import {
  loginAdmin,
  refreshAdminSession,
  revokeAdminSession,
  verifyAdminAccessToken
} from './repository.js'

type AuthRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

const invalidCredentialsMessage = 'Invalid email or password.'
const invalidSessionMessage = 'Admin session is invalid or expired.'

function sendAuthError(
  reply: FastifyReply,
  requestId: string,
  message: string,
  statusCode = 401
) {
  return reply.status(statusCode).send({
    error: {
      code: 'unauthorized',
      message,
      requestId
    }
  })
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  options: AuthRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)

  app.get('/auth/admin/me', { preHandler: requireAdmin }, async (request) => ({
    ok: true,
    auth: request.admin
  }))

  app.post(
    '/auth/admin/login',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute'
        }
      }
    },
    async (request, reply) => {
      const parsed = adminLoginRequestSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          error: {
            code: 'bad_request',
            message: 'Invalid login payload.',
            requestId: request.id
          }
        })
      }

      const result = await loginAdmin(options.database.pool, parsed.data)

      if (!result) {
        return sendAuthError(reply, request.id, invalidCredentialsMessage)
      }

      return result
    }
  )

  app.post('/auth/admin/verify-session', async (request, reply) => {
    const parsed = adminVerifySessionRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid session payload.',
          requestId: request.id
        }
      })
    }

    const result = await verifyAdminAccessToken(
      options.database.pool,
      parsed.data.accessToken,
      request.id
    )

    if (!result) {
      return sendAuthError(reply, request.id, invalidSessionMessage)
    }

    return result
  })

  app.post('/auth/admin/refresh', async (request, reply) => {
    const parsed = adminRefreshSessionRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid refresh payload.',
          requestId: request.id
        }
      })
    }

    const result = await refreshAdminSession(options.database.pool, parsed.data.refreshToken)

    if (!result) {
      return sendAuthError(reply, request.id, invalidSessionMessage)
    }

    return result
  })

  app.post('/auth/admin/logout', async (request, reply) => {
    const parsed = adminLogoutRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid logout payload.',
          requestId: request.id
        }
      })
    }

    await revokeAdminSession(options.database.pool, parsed.data)
    options.liveHub.broadcastAdminAuthInvalid()

    return {
      ok: true
    }
  })
}
