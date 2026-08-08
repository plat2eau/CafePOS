import {
  menuCategoryOrderRequestSchema,
  menuCategoryRequestSchema,
  menuCategoryStatusRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import {
  assertCafeCanActivateMenuCategory,
  assertCafeCanCreateMenuCategory,
  createRequireCafeMutation
} from '../entitlements/service.js'
import { findCafeTenantBySlug } from '../tenancy/repository.js'
import {
  createMenuCategory,
  getAdminMenuCategories,
  getMenuCategories,
  getMenuItems,
  getTables,
  updateMenuCategory,
  updateMenuCategoryOrder,
  updateMenuCategoryStatus
} from './repository.js'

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

function sendBadRequest(reply: FastifyReply, message: string) {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

function sendNotFound(reply: FastifyReply, message: string) {
  reply.status(404).send(notFound(reply.request.id, message))
}

async function resolvePublicMenuCafeId(
  options: MenuRoutesOptions,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = request.query as { cafeSlug?: string }
  const cafeSlug = query.cafeSlug?.trim()

  if (!cafeSlug) {
    sendBadRequest(reply, 'Cafe slug is required.')
    return null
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
  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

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

  app.get('/admin/menu/categories', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getAdminMenuCategories(options.database.pool, request.cafe!)
  })

  app.post('/admin/menu/categories', { preHandler: [requireOwnerOrAdmin, requireCafeMutation] }, async (request, reply) => {
    const parsed = menuCategoryRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu category payload.')
    const limitMessage = await assertCafeCanCreateMenuCategory(options.database.pool, request.cafe!)

    if (limitMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: limitMessage,
          requestId: request.id
        }
      })
    }

    return createMenuCategory(options.database.pool, request.cafe!, parsed.data)
  })

  app.patch(
    '/admin/menu/categories/order',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const parsed = menuCategoryOrderRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid menu category order payload.')

      const result = await updateMenuCategoryOrder(
        options.database.pool,
        request.cafe!,
        parsed.data
      )

      return result ?? sendNotFound(reply, 'Menu category was not found.')
    }
  )

  app.patch(
    '/admin/menu/categories/:categoryId',
      { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { categoryId: string }
      const parsed = menuCategoryRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid menu category payload.')

      const result = await updateMenuCategory(
        options.database.pool,
        request.cafe!,
        params.categoryId,
        parsed.data
      )

      return result ?? sendNotFound(reply, 'Menu category was not found.')
    }
  )

  app.patch(
    '/admin/menu/categories/:categoryId/status',
      { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { categoryId: string }
      const parsed = menuCategoryStatusRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid menu category status payload.')
      if (parsed.data.isActive) {
        const limitMessage = await assertCafeCanActivateMenuCategory(
          options.database.pool,
          request.cafe!,
          params.categoryId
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
      }

      const result = await updateMenuCategoryStatus(
        options.database.pool,
        request.cafe!,
        params.categoryId,
        parsed.data
      )

      return result ?? sendNotFound(reply, 'Menu category was not found.')
    }
  )
}
