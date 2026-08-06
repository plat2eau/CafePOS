import type { AdminAuthContext, SelectedCafeSummary } from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { verifyAdminAccessToken } from '../../domains/auth/repository.js'
import type { Database } from '../postgres/pool.js'
import { setRequestLogContext } from './request-log-context.js'

declare module 'fastify' {
  interface FastifyRequest {
    admin: AdminAuthContext | null
    cafe: CafeRequestContext | null
  }
}

export type CafeRequestContext = {
  requestId: string
  userId: string
  cafeId: string
  role: SelectedCafeSummary['role']
  membershipId: string
  membershipStatus: SelectedCafeSummary['membershipStatus']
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

function forbidden(reply: FastifyReply, message: string) {
  return reply.status(403).send({
    error: {
      code: 'forbidden',
      message,
      requestId: reply.request.id
    }
  })
}

function badRequest(reply: FastifyReply, message: string) {
  return reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

function getHeaderValue(request: FastifyRequest, name: string) {
  const value = request.headers[name]

  return Array.isArray(value) ? value[0] : value
}

function resolveCafeContext(auth: AdminAuthContext, request: FastifyRequest): CafeRequestContext | null {
  const requestedCafeId = getHeaderValue(request, 'x-cafepos-cafe-id')?.trim()
  const selectedCafeId = requestedCafeId || auth.activeCafe?.id
  const membership = selectedCafeId
    ? (auth.memberships ?? []).find(
        (item) => item.cafe.id === selectedCafeId && item.status === 'active'
      )
    : null

  if (!membership) {
    return null
  }

  return {
    requestId: request.id,
    userId: auth.userId,
    cafeId: membership.cafe.id,
    role: membership.role,
    membershipId: membership.membershipId,
    membershipStatus: membership.status
  }
}

export function createRequireAdmin(database: Database) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const startedAt = performance.now()
    const authorization = request.headers.authorization ?? ''
    const [scheme, token] = authorization.split(' ')

    request.admin = null
    request.cafe = null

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
    request.cafe = resolveCafeContext(result.auth, request)
    setRequestLogContext(request, {
      actorType: 'admin',
      cafeId: request.cafe?.cafeId,
      userId: result.auth.userId
    })
    request.log.debug(
      {
        elapsedMs: Math.round(performance.now() - startedAt),
        cafeId: request.cafe?.cafeId,
        requestId: request.id,
        route: request.url,
        status: 'ok',
        userId: result.auth.userId
      },
      'admin auth timing'
    )
  }
}

export function createRequireCafeContext(database: Database) {
  const requireAdmin = createRequireAdmin(database)

  return async (request: FastifyRequest, reply: FastifyReply) => {
    await requireAdmin(request, reply)

    if (reply.sent) {
      return
    }

    const requestedCafeId = getHeaderValue(request, 'x-cafepos-cafe-id')?.trim()

    if (!request.cafe) {
      return requestedCafeId
        ? forbidden(reply, 'Cafe membership is required for the selected cafe.')
        : badRequest(reply, 'Active cafe selection is required.')
    }
  }
}

export function createRequireCafeRole(
  database: Database,
  allowedRoles: readonly CafeRequestContext['role'][]
) {
  const requireCafeContext = createRequireCafeContext(database)

  return async (request: FastifyRequest, reply: FastifyReply) => {
    await requireCafeContext(request, reply)

    if (reply.sent) {
      return
    }

    if (!request.cafe || !allowedRoles.includes(request.cafe.role)) {
      return forbidden(reply, 'This cafe role is not allowed to perform that action.')
    }
  }
}

export function createRequireOwner(database: Database) {
  return createRequireCafeRole(database, ['owner'])
}

export function createRequireOwnerOrAdmin(database: Database) {
  return createRequireCafeRole(database, ['owner', 'admin'])
}
