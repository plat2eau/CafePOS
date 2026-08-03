'use server'

import { revalidatePath } from 'next/cache'
import { adminProfileUpdateRequestSchema } from '@cafepos/backend-contract'
import type { AdminProfileFormState } from '@/features/cafe-settings/AdminProfileSettingsForm'
import { backend } from '@/lib/backend'
import { requireAdminAuth } from '@/lib/admin-auth'

function getOptionalText(formData: FormData, name: string) {
  const value = formData.get(name)

  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()

  return trimmed.length > 0 ? trimmed : null
}

function toFieldErrors(error: { flatten: () => { fieldErrors: Record<string, string[]> } }) {
  const { fieldErrors } = error.flatten()

  return Object.fromEntries(
    Object.entries(fieldErrors).flatMap(([field, messages]) =>
      messages[0] ? [[field, messages[0]]] : []
    )
  )
}

export async function updateAdminProfileAction(
  _previousState: AdminProfileFormState,
  formData: FormData
): Promise<AdminProfileFormState> {
  await requireAdminAuth()

  const parsed = adminProfileUpdateRequestSchema.safeParse({
    displayName: getOptionalText(formData, 'displayName'),
    email: getOptionalText(formData, 'email') ?? '',
    avatarUrl: getOptionalText(formData, 'avatarUrl'),
    currentPassword: null,
    newPassword: null
  })

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the highlighted fields and try again.'
    }
  }

  const result = await backend.auth.updateProfile(parsed.data)

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    }
  }

  revalidatePath('/admin/owner/account')

  return {
    ok: true,
    message: 'Profile saved.'
  }
}

export async function updateAdminPasswordAction(
  _previousState: AdminProfileFormState,
  formData: FormData
): Promise<AdminProfileFormState> {
  const auth = await requireAdminAuth()
  const newPassword = getOptionalText(formData, 'newPassword')
  const confirmNewPassword = getOptionalText(formData, 'confirmNewPassword')

  if (newPassword !== confirmNewPassword) {
    return {
      ok: false,
      fieldErrors: {
        confirmNewPassword: 'Confirm password must match the new password.'
      },
      message: 'Check the highlighted fields and try again.'
    }
  }

  const parsed = adminProfileUpdateRequestSchema.safeParse({
    displayName: auth.profile.display_name,
    email: auth.email ?? '',
    avatarUrl: auth.profile.avatar_url,
    currentPassword: getOptionalText(formData, 'currentPassword'),
    newPassword
  })

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the highlighted fields and try again.'
    }
  }

  const result = await backend.auth.updateProfile(parsed.data)

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    }
  }

  return {
    ok: true,
    message: 'Password changed.'
  }
}
