import 'server-only'

import type { AdminAuthContext } from '@/lib/admin-auth'

import { BackendHttpError, createBackendHttpClient } from './client'

type LoadAdminContextFromTokensInput = {
  accessToken: string
  refreshToken: string
}

type LoadAdminContextFromTokensResult = {
  auth: AdminAuthContext | null
  refreshedSession: {
    accessToken: string
    refreshToken: string
  } | null
}

function isRecoverableAuthError(error: unknown): error is BackendHttpError {
  return error instanceof BackendHttpError && [400, 401].includes(error.status)
}

export async function loadAdminContextFromServiceTokens({
  accessToken,
  refreshToken
}: LoadAdminContextFromTokensInput): Promise<LoadAdminContextFromTokensResult> {
  const client = createBackendHttpClient()

  try {
    const result = await client.verifyAdminSession({
      accessToken,
      refreshToken
    })

    return {
      auth: result.auth,
      refreshedSession: null
    }
  } catch (error) {
    if (!isRecoverableAuthError(error)) {
      throw error
    }
  }

  try {
    const result = await client.refreshAdminSession({
      refreshToken
    })

    return {
      auth: result.auth,
      refreshedSession: {
        accessToken: result.session.accessToken,
        refreshToken: result.session.refreshToken
      }
    }
  } catch (error) {
    if (!isRecoverableAuthError(error)) {
      throw error
    }

    return {
      auth: null,
      refreshedSession: null
    }
  }
}
