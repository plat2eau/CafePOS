import type { FastifyReply } from 'fastify'

import type { MutationResult } from './types.js'

export function sendMutation(reply: FastifyReply, result: MutationResult): MutationResult | undefined {
  if (!result.ok) {
    reply.status(result.status).send({
      error: {
        code: result.code,
        message: result.message,
        requestId: reply.request.id
      }
    })
    return undefined
  }

  return result
}

export function sendBadRequest(reply: FastifyReply, message: string): void {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export function broadcastTabsChanged(
  reply: FastifyReply,
  reason: string,
  input: {
    cafeId: string
    liveHub: {
      broadcastAdminOverviewChanged(message: { cafeId: string; reason: string }): void
    }
  }
) {
  input.liveHub.broadcastAdminOverviewChanged({
    cafeId: input.cafeId,
    reason
  })
  reply.request.log.debug(
    {
      cafeId: input.cafeId,
      reason,
      requestId: reply.request.id,
      stage: 'broadcast'
    },
    'tabs/out-checks mutation broadcast'
  )
}
