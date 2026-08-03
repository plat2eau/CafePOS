'use server'

import { revalidatePath } from 'next/cache'
import { parseCafeSettingsForm, toFieldErrors } from '@/features/cafe-settings/helpers'
import type { CafeSettingsFormState } from '@/features/cafe-settings/types'
import { backend } from '@/lib/backend'
import { requireAdminAuth } from '@/lib/admin-auth'

export async function updateCafeSettingsAction(
  _previousState: CafeSettingsFormState,
  formData: FormData
): Promise<CafeSettingsFormState> {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role === 'staff') {
    return {
      ok: false,
      message: 'Only owners and admins can update cafe settings.'
    }
  }

  const parsed = parseCafeSettingsForm(formData)

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the highlighted fields and try again.'
    }
  }

  const result = await backend.cafeSettings.updateSettings(parsed.data)

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    }
  }

  revalidatePath('/admin', 'layout')
  revalidatePath('/admin/owner/account')
  revalidatePath('/admin/settings')

  return {
    ok: true,
    message: 'Cafe settings saved.'
  }
}
