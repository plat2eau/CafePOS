import { logApiError } from '@/lib/api-errors'
import type { AdminAuthContext } from '@/lib/admin-auth'
import { mutationError } from '@/lib/backend/supabase/admin-live-ordering'
import type {
  VerifyAdminSessionInput,
  VerifyAdminSessionResult
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export type LoadAdminContextFromTokensInput = {
  accessToken: string
  refreshToken: string
}

export type LoadAdminContextFromTokensResult = {
  auth: AdminAuthContext | null
  refreshedSession:
    | {
        accessToken: string
        refreshToken: string
      }
    | null
}

export async function loadAdminContextFromTokens({
  accessToken,
  refreshToken
}: LoadAdminContextFromTokensInput): Promise<LoadAdminContextFromTokensResult> {
  const supabase = createServerSupabaseClient()
  const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken
  })

  const session = sessionData.session
  const user = sessionData.user

  if (sessionError || !user) {
    logApiError('adminAuth.getAdminAuthContext.setSession', sessionError)
    return {
      auth: null,
      refreshedSession: null
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from('staff_profiles')
    .select('user_id, role, display_name, created_at')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError || !profile) {
    logApiError('adminAuth.getAdminAuthContext.staffProfile', profileError)
    return {
      auth: null,
      refreshedSession: null
    }
  }

  return {
    auth: {
      userId: user.id,
      email: user.email ?? null,
      profile
    },
    refreshedSession:
      session?.access_token && session.refresh_token
        ? {
            accessToken: session.access_token,
            refreshToken: session.refresh_token
          }
        : null
  }
}

export async function verifyAdminSession({
  accessToken
}: VerifyAdminSessionInput): Promise<VerifyAdminSessionResult> {
  const supabase = createServerSupabaseClient()
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser(accessToken)

  if (userError || !user) {
    return mutationError('Could not verify this Supabase session.', 401, {
      code: 'supabase_session_invalid',
      context: 'admin.session.post.getUser',
      cause: userError
    })
  }

  const { data: profile, error: profileError } = await supabase
    .from('staff_profiles')
    .select('user_id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError || !profile) {
    logApiError('admin.session.post.staffProfile', profileError)
    return mutationError('This account does not have staff access yet.', 403, {
      code: 'staff_access_missing'
    })
  }

  return {
    ok: true
  }
}
