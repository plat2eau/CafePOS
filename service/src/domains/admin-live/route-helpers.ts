import type { FastifyReply } from 'fastify'

import type { MutationResult } from './mutation-result.js'

export function badRequest(reply: FastifyReply, message: string): void {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export function sendMutation(
  reply: FastifyReply,
  result: MutationResult
): MutationResult | undefined {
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
