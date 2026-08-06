export type ApiFetchResult<T> =
  | {
      ok: true
      data: T
      response: Response
    }
  | {
      ok: false
      status: number | null
      message: string
      code?: string
      response?: Response
    }

import { captureFailedApiCall } from './error-monitoring'

type ApiErrorPayload = {
  message?: string
  code?: string
}

let isRedirectingToAdminLogin = false

async function readJsonPayload(response: Response) {
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    return null
  }

  return (await response.json().catch(() => null)) as unknown
}

function getRequestPath(input: RequestInfo | URL) {
  if (input instanceof URL) {
    return input.pathname
  }

  if (typeof Request !== 'undefined' && input instanceof Request) {
    return new URL(input.url).pathname
  }

  if (typeof input !== 'string') {
    return ''
  }

  if (typeof window === 'undefined') {
    return input.split('?')[0] ?? ''
  }

  try {
    return new URL(input, window.location.origin).pathname
  } catch {
    return input.split('?')[0] ?? ''
  }
}

function shouldRedirectToAdminLogin(
  input: RequestInfo | URL,
  init: RequestInit,
  response: Response,
  errorPayload: ApiErrorPayload | null
) {
  if (typeof window === 'undefined' || response.status !== 401) {
    return false
  }

  if (window.location.pathname.startsWith('/admin/login')) {
    return false
  }

  if (errorPayload?.code === 'invalid_admin_credentials') {
    return false
  }

  const requestPath = getRequestPath(input)
  const method = (init.method ?? 'GET').toUpperCase()
  const isLoginRequest = requestPath === '/api/admin/session' && method === 'POST'

  return requestPath.startsWith('/api/admin') && !isLoginRequest
}

function redirectToAdminLogin() {
  if (isRedirectingToAdminLogin) {
    return
  }

  isRedirectingToAdminLogin = true
  window.location.replace('/admin/login?error=unauthorized')
}

export async function apiFetch<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  fallbackMessage: string
): Promise<ApiFetchResult<T>> {
  let response: Response

  try {
    response = await fetch(input, init)
  } catch {
    captureFailedApiCall(input, init, null)
    return {
      ok: false,
      status: null,
      message: 'Network error. Check your connection and try again.'
    }
  }

  const payload = await readJsonPayload(response)

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload | null
    const message = errorPayload?.message ?? fallbackMessage

    if (shouldRedirectToAdminLogin(input, init, response, errorPayload)) {
      redirectToAdminLogin()
    }

    captureFailedApiCall(input, init, response.status)

    return {
      ok: false,
      status: response.status,
      message,
      code: errorPayload?.code,
      response
    }
  }

  return {
    ok: true,
    data: payload as T,
    response
  }
}

