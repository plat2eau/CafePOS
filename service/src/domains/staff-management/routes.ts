import {
  staffInviteRequestSchema,
  staffRoleRequestSchema,
  staffStatusRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwner, createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import {
  getAdminStaffMembers,
  inviteStaffMember,
  updateStaffMemberRole,
  updateStaffMemberStatus
} from './repository.js'

type StaffManagementRoutesOptions = {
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

export async function registerStaffManagementRoutes(
  app: FastifyInstance,
  options: StaffManagementRoutesOptions
): Promise<void> {
  const requireOwner = createRequireOwner(options.database)
  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)

  app.get('/admin/staff', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getAdminStaffMembers(options.database.pool, request.cafe!)
  })

  app.post('/admin/staff', { preHandler: requireOwner }, async (request, reply) => {
    const parsed = staffInviteRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff invite payload.')

    const result = await inviteStaffMember(options.database.pool, request.cafe!, parsed.data)

    return result ?? sendError(reply, 404, 'not_found', 'Create this admin user before granting cafe access.')
  })

  app.patch('/admin/staff/:membershipId/role', { preHandler: requireOwner }, async (request, reply) => {
    const params = request.params as { membershipId: string }
    const parsed = staffRoleRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff role payload.')

    const result = await updateStaffMemberRole(
      options.database.pool,
      request.cafe!,
      params.membershipId,
      parsed.data
    )

    return result ?? sendError(reply, 404, 'not_found', 'Editable staff membership was not found.')
  })

  app.patch('/admin/staff/:membershipId/status', { preHandler: requireOwner }, async (request, reply) => {
    const params = request.params as { membershipId: string }
    const parsed = staffStatusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff status payload.')

    const result = await updateStaffMemberStatus(
      options.database.pool,
      request.cafe!,
      params.membershipId,
      parsed.data
    )

    return result ?? sendError(reply, 404, 'not_found', 'Deactivatable staff membership was not found.')
  })
}
