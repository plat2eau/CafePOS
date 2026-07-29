import {
  staffCreateRequestSchema,
  staffInviteRequestSchema,
  staffRoleRequestSchema,
  staffStatusRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwner, createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  createStaffMember,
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
  const requireStaffInvite = createRequireCafeMutation(options.database, 'staff_invite')
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/staff', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getAdminStaffMembers(options.database.pool, request.cafe!)
  })

  app.post('/admin/staff', { preHandler: [requireOwner, requireStaffInvite] }, async (request, reply) => {
    const parsed = staffInviteRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff invite payload.')

    const result = await inviteStaffMember(options.database.pool, request.cafe!, parsed.data)

    return result ?? sendError(reply, 404, 'not_found', 'Create this admin user before granting cafe access.')
  })

  app.post('/admin/staff/users', { preHandler: [requireOwner, requireStaffInvite] }, async (request, reply) => {
    const parsed = staffCreateRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff user payload.')

    const result = await createStaffMember(options.database.pool, request.cafe!, parsed.data)

    if (result === 'user_exists') {
      return sendError(reply, 409, 'conflict', 'That admin user already exists. Grant access instead.')
    }

    return result
  })

  app.patch('/admin/staff/:membershipId/role', { preHandler: [requireOwner, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { membershipId: string }
    const parsed = staffRoleRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff role payload.')

    const result = await updateStaffMemberRole(
      options.database.pool,
      request.cafe!,
      params.membershipId,
      parsed.data
    )

    if (result === 'last_owner') {
      return sendError(reply, 409, 'conflict', 'A cafe must have at least one active owner.')
    }

    return result ?? sendError(reply, 404, 'not_found', 'Editable staff membership was not found.')
  })

  app.patch('/admin/staff/:membershipId/status', { preHandler: [requireOwner, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { membershipId: string }
    const parsed = staffStatusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendError(reply, 400, 'bad_request', 'Invalid staff status payload.')

    const result = await updateStaffMemberStatus(
      options.database.pool,
      request.cafe!,
      params.membershipId,
      parsed.data
    )

    if (result === 'last_owner') {
      return sendError(reply, 409, 'conflict', 'A cafe must have at least one active owner.')
    }

    return result ?? sendError(reply, 404, 'not_found', 'Deactivatable staff membership was not found.')
  })
}
