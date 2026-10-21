import { tableQrMappingRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'
import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import { attachTableQrMapping, deleteTableQrMapping, getTableQrMappings } from './table-qr-mapping-repository.js'

export async function registerTableQrMappingRoutes(app: FastifyInstance, { database }: { database: Database }) {
  const manager = createRequireOwnerOrAdmin(database)
  const mutation = createRequireCafeMutation(database)
  app.get('/admin/tables/:tableId/qr-mappings', { preHandler: manager }, async (request, reply) => {
    const { tableId } = request.params as { tableId: string }
    const result = await getTableQrMappings(database.pool, request.cafe!, tableId)
    return result ?? reply.status(404).send({ error: { code: 'not_found', message: 'Table was not found.', requestId: request.id } })
  })
  app.post('/admin/tables/:tableId/qr-mappings', { preHandler: [manager, mutation] }, async (request, reply) => {
    const { tableId } = request.params as { tableId: string }
    const parsed = tableQrMappingRequestSchema.safeParse(request.body)
    if (!parsed.success) return reply.status(400).send({ error: { code: 'bad_request', message: 'Enter a valid QR UUID.', requestId: request.id } })
    const result = await attachTableQrMapping(database.pool, request.cafe!, tableId, parsed.data.token)
    if (result === 'not_found' || result === 'conflict') {
      return reply.status(result === 'not_found' ? 404 : 409).send({ error: {
        code: result, message: result === 'conflict' ? 'This QR hash is already assigned to another table.' : 'Table was not found.', requestId: request.id
      } })
    }
    if (result === 'created') await writeAdminAuditEvent(database, request, {
      action: 'table.qr_attached', entityType: 'table', entityId: tableId,
      summary: 'Attached QR hash to table.', metadata: { token: parsed.data.token }
    })
    return getTableQrMappings(database.pool, request.cafe!, tableId)
  })
  app.delete('/admin/tables/:tableId/qr-mappings/:token', { preHandler: [manager, mutation] }, async (request, reply) => {
    const { tableId, token } = request.params as { tableId: string; token: string }
    const parsed = tableQrMappingRequestSchema.safeParse({ token })
    if (!parsed.success) return reply.status(400).send({ error: { code: 'bad_request', message: 'Invalid QR hash.', requestId: request.id } })
    const mappings = await getTableQrMappings(database.pool, request.cafe!, tableId)
    if (!mappings) return reply.status(404).send({ error: { code: 'not_found', message: 'Table was not found.', requestId: request.id } })
    const deleted = await deleteTableQrMapping(database.pool, request.cafe!, tableId, parsed.data.token)
    if (deleted) await writeAdminAuditEvent(database, request, {
      action: 'table.qr_deleted', entityType: 'table', entityId: tableId,
      summary: 'Deleted QR mapping from table.', metadata: { qrHash: parsed.data.token }
    })
    return getTableQrMappings(database.pool, request.cafe!, tableId)
  })

}
