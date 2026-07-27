'use client'

import { apiFetch } from '@/lib/api-client'

export type ServiceAdminClientSignInResult =
  | {
      ok: true
      redirectPath: string
    }
  | {
      ok: false
      message: string
    }

export async function signInAdminServiceClient(
  email: string,
  password: string
): Promise<ServiceAdminClientSignInResult> {
  const result = await apiFetch<{ ok: boolean; redirectPath?: string }>(
    '/api/admin/session',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password
      })
    },
    'Could not sign in right now.'
  )

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    }
  }

  return {
    ok: true,
    redirectPath: result.data.redirectPath ?? '/admin/sessions'
  }
}
