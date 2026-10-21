import { z } from 'zod'
import { findCafeTenantBySlug } from '../tenancy/repository.js'
import {
  tableRequestSchema,
  tableStatusRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import {
  assertCafeCanActivateTable,
  assertCafeCanCreateTable,
  createRequireCafeMutation
} from '../entitlements/service.js'
import {
  createTable,
  resolveTableCode,
  resolveGlobalTableQr,
  getAdminTables,
  updateTable,
  updateTableStatus
} from './table-management-repository.js'

type TableManagementRoutesOptions = {
  database: Database
}

function sendError(reply: FastifyReply, status: number, code: string, message: string) {
  reply.status(status).send({
    error: {
      code,
      message,
      requestId: reply.request.id
    }
  })
}

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
}

export async function registerTableManagementRoutes(
  app: FastifyInstance,
  options: TableManagementRoutesOptions
): Promise<void> {
  app.get('/q/:token/resolve', async (request, reply) => {
    const { token } = request.params as { token: string }
    if (!z.string().uuid().safeParse(token).success) return sendError(reply, 404, 'not_found', 'QR code was not found.')
    const result = await resolveGlobalTableQr(options.database.pool, token)
    return result ?? sendError(reply, 404, 'not_found', 'QR code was not found.')
  })

  app.get('/c/:cafeSlug/tables/:code/resolve', async (request, reply) => {
    const { cafeSlug, code } = request.params as { cafeSlug: string; code: string }
    const cafe = await findCafeTenantBySlug(options.database.pool, cafeSlug)
    if (!cafe) return sendError(reply, 404, 'not_found', 'Cafe was not found.')
    const result = await resolveTableCode(options.database.pool, { cafeId: cafe.id }, code)
    return result ?? sendError(reply, 404, 'not_found', 'Table was not found.')
  })

  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/tables', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getAdminTables(options.database.pool, request.cafe!)
  })

  app.post('/admin/tables', { preHandler: [requireOwnerOrAdmin, requireCafeMutation] }, async (request, reply) => {
    const parsed = tableRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid table payload.')
    const limitMessage = await assertCafeCanCreateTable(options.database.pool, request.cafe!)

    if (limitMessage) return sendError(reply, 403, 'forbidden', limitMessage)

    try {
      return await createTable(options.database.pool, request.cafe!, parsed.data)
    } catch (error) {
      if (isUniqueViolation(error)) {
        return sendError(reply, 409, 'conflict', 'That table ID or QR code is already used in this cafe.')
      }

      throw error
    }
  })

  app.patch('/admin/tables/:tableId', { preHandler: [requireOwnerOrAdmin, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { tableId: string }
    const parsed = tableRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid table payload.')

    try {
      const result = await updateTable(options.database.pool, request.cafe!, params.tableId, parsed.data)
      return result ?? sendError(reply, 404, 'not_found', 'Table was not found.')
    } catch (error) {
      if (isUniqueViolation(error)) return sendError(reply, 409, 'conflict', 'That QR code is already used in this cafe.')
      throw error
    }
  })

  app.patch(
    '/admin/tables/:tableId/status',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { tableId: string }
      const parsed = tableStatusRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid table status payload.')
      if (parsed.data.isActive) {
        const limitMessage = await assertCafeCanActivateTable(
          options.database.pool,
          request.cafe!,
          params.tableId
        )

        if (limitMessage) return sendError(reply, 403, 'forbidden', limitMessage)
      }

      const result = await updateTableStatus(
        options.database.pool,
        request.cafe!,
        params.tableId,
        parsed.data
      )

      return result ?? sendError(reply, 404, 'not_found', 'Table was not found.')
    }
  )
}
