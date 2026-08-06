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
