'use server'

import { revalidatePath } from 'next/cache'
import {
  staffInviteRequestSchema,
  staffRoleRequestSchema,
  staffStatusRequestSchema
} from '@cafepos/backend-contract'
import type { StaffFormState } from '@/features/staff-management/types'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

function ensureOwner(role: string | undefined): StaffFormState | null {
  return role === 'owner'
    ? null
    : {
        ok: false,
        message: 'Only owners can manage staff access.'
      }
}

export async function inviteStaffAction(
  _previousState: StaffFormState,
  formData: FormData
): Promise<StaffFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureOwner(auth.activeCafe?.role)

  if (denied) return denied

  const parsed = staffInviteRequestSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role')
  })

  if (!parsed.success) return { ok: false, message: 'Enter a valid email and staff role.' }

  const result = await backend.staff.inviteStaff(parsed.data)

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/staff')

  return { ok: true, message: 'Staff access granted.' }
}

export async function updateStaffRoleAction(
  _previousState: StaffFormState,
  formData: FormData
): Promise<StaffFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureOwner(auth.activeCafe?.role)

  if (denied) return denied

  const membershipId = String(formData.get('membershipId') ?? '').trim()
  const parsed = staffRoleRequestSchema.safeParse({ role: formData.get('role') })

  if (!membershipId || !parsed.success) return { ok: false, message: 'Choose a valid staff role.' }

  const result = await backend.staff.updateRole({ membershipId, ...parsed.data })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/staff')

  return { ok: true, message: 'Staff role updated.' }
}

export async function updateStaffStatusAction(
  _previousState: StaffFormState,
  formData: FormData
): Promise<StaffFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureOwner(auth.activeCafe?.role)

  if (denied) return denied

  const membershipId = String(formData.get('membershipId') ?? '').trim()
  const parsed = staffStatusRequestSchema.safeParse({ status: formData.get('status') })

  if (!membershipId || !parsed.success) return { ok: false, message: 'Choose a valid staff status.' }

  const result = await backend.staff.updateStatus({ membershipId, ...parsed.data })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/staff')

  return { ok: true, message: parsed.data.status === 'active' ? 'Staff reactivated.' : 'Staff deactivated.' }
}
