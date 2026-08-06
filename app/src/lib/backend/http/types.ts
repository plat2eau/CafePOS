import type { ServiceErrorCode, ServiceErrorResponse } from '@cafepos/backend-contract'
import type { z } from 'zod'

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export type HttpClientOptions = {
  baseUrl: string
  timeoutMs?: number
}

export type RequestOptions<TSchema extends z.ZodTypeAny> = {
  accessToken?: string
  cafeId?: string
  cache?: RequestCache
  method?: HttpMethod
  body?: unknown
  schema: TSchema
}

export class BackendHttpError extends Error {
  readonly code: ServiceErrorCode
  readonly requestId: string | null
  readonly status: number

  constructor(status: number, error: ServiceErrorResponse['error']) {
    super(error.message)
    this.name = 'BackendHttpError'
    this.code = error.code
    this.requestId = error.requestId
    this.status = status
  }
}
