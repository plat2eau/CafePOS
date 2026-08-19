import type { FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import type { ServiceConfig } from '../../infra/config/env.js'

export const statusSchema = z.enum(['trialing', 'active', 'past_due', 'disabled'])

export const updateSubscriptionSchema = z.object({
  notes: z.string().max(2000).nullable().optional(),
  planCode: z.string().regex(/^[a-z0-9]([a-z0-9_]*[a-z0-9])?$/).optional(),
  status: statusSchema,
  trialEndsAt: z.string().datetime().nullable().optional()
})

const overrideLimitSchema = z.number().int().positive().nullable().optional()
const overrideFeatureSchema = z.boolean().nullable().optional()

export const updateEntitlementsSchema = z.object({
  features: z
    .object({
      advancedAnalytics: overrideFeatureSchema,
      basicReports: overrideFeatureSchema,
      csvExports: overrideFeatureSchema,
      multiOutlet: overrideFeatureSchema,
      nativePrinterBridge: overrideFeatureSchema,
      purchaseTracking: overrideFeatureSchema,
      tabs: overrideFeatureSchema
    })
    .optional(),
  limits: z
    .object({
      activeLiveSessionLimit: overrideLimitSchema,
      maxActiveMenuCategories: overrideLimitSchema,
      maxActiveMenuItems: overrideLimitSchema,
      maxActiveTables: overrideLimitSchema,
      maxStaffUsers: overrideLimitSchema,
      monthlyServiceSessionLimit: overrideLimitSchema,
      websocketConnectionLimit: overrideLimitSchema
    })
    .optional(),
  notes: z.string().max(2000).nullable().optional()
})

export const updateCustomerSuccessSchema = z.object({
  customerNotes: z.string().trim().max(4000).nullable().optional(),
  hardwareSetupStatus: z
    .enum(['not_started', 'planned', 'ready', 'blocked'])
    .optional(),
  internalOwner: z.string().trim().max(120).nullable().optional(),
  lastContactedAt: z.string().datetime().nullable().optional(),
  onboardingStatus: z
    .enum(['not_started', 'in_progress', 'ready', 'blocked'])
    .optional(),
  renewalRisk: z.boolean().optional()
})

function headerValue(request: FastifyRequest, name: string) {
  const value = request.headers[name]

  return Array.isArray(value) ? value[0] : value
}

export function error(reply: FastifyReply, statusCode: number, code: string, message: string) {
  return reply.status(statusCode).send({
    error: {
      code,
      message,
      requestId: reply.request.id
    }
  })
}

export function createRequireSupportKey(config: Pick<ServiceConfig, 'SUPPORT_CONSOLE_KEY'>) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const configuredKey = config.SUPPORT_CONSOLE_KEY
    const providedKey = headerValue(request, 'x-cafepos-support-key')

    if (!configuredKey) {
      return error(reply, 404, 'not_found', 'Support console is not enabled.')
    }

    if (providedKey !== configuredKey) {
      return error(reply, 401, 'unauthorized', 'Support console access is required.')
    }
  }
}
