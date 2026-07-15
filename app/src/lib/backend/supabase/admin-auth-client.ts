'use client'

import { createBrowserSupabaseClient } from '@/lib/supabase/client'

export type AdminClientSignInResult =
  | {
      ok: true
      accessToken: string
      refreshToken: string
    }
  | {
      ok: false
      message: string
    }

export async function signInAdminClient(
  email: string,
  password: string
): Promise<AdminClientSignInResult> {
  const supabase = createBrowserSupabaseClient()
  const { data, error } = await supabase.auth
    .signInWithPassword({
      email,
      password
    })
    .catch((signInError: unknown) => ({
      data: { session: null, user: null },
      error:
        signInError instanceof Error ? signInError : new Error('Could not sign in right now.')
    }))

  if (error || !data.session) {
    return {
      ok: false,
      message: error?.message ?? 'Could not sign in right now.'
    }
  }

  return {
    ok: true,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token
  }
}

export async function signOutAdminClient() {
  const supabase = createBrowserSupabaseClient()
  await supabase.auth.signOut().catch(() => undefined)
}
