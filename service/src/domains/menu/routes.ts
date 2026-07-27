import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import {
  defaultCafeId,
  findCafeTenantBySlug
} from '../tenancy/repository.js'
import { getMenuCategories, getMenuItems, getTables } from './repository.js'

type MenuRoutesOptions = {
  database: Database
}

function notFound(requestId: string, message: string) {
  return {
    error: {
      code: 'not_found',
      message,
      requestId
    }
  }
}

async function resolvePublicMenuCafeId(
  options: MenuRoutesOptions,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = request.query as { cafeSlug?: string }
  const cafeSlug = query.cafeSlug?.trim()

  if (!cafeSlug) {
    return defaultCafeId
  }

  const cafe = await findCafeTenantBySlug(options.database.pool, cafeSlug)

  if (!cafe) {
    reply.status(404).send(notFound(request.id, 'Cafe was not found.'))
    return null
  }

  return cafe.id
}

export async function registerMenuRoutes(
  app: FastifyInstance,
  options: MenuRoutesOptions
): Promise<void> {
  app.get('/menu/categories', async (request, reply) => {
    const cafeId = await resolvePublicMenuCafeId(options, request, reply)

    return cafeId
      ? getMenuCategories(options.database.pool, { cafeId }, request.id)
      : undefined
  })
  app.get('/menu/items', async (request, reply) => {
    const cafeId = await resolvePublicMenuCafeId(options, request, reply)

    return cafeId ? getMenuItems(options.database.pool, { cafeId }, request.id) : undefined
  })
  app.get('/menu/tables', async (request, reply) => {
    const cafeId = await resolvePublicMenuCafeId(options, request, reply)

    return cafeId ? getTables(options.database.pool, { cafeId }, request.id) : undefined
  })
}
