'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdminAuth, setActiveCafeCookie } from '@/lib/admin-auth'

export async function selectActiveCafe(formData: FormData) {
  const auth = await requireAdminAuth()
  const cafeId = String(formData.get('cafeId') ?? '')
  const membership = (auth.memberships ?? []).find(
    (item) =>
      item.cafe.id === cafeId &&
      item.status === 'active' &&
      Boolean(item.cafe.planCode && item.cafe.planIsActive)
  )

  if (!membership) {
    redirect('/admin/cafe?error=invalid-cafe')
  }

  await setActiveCafeCookie(membership.cafe.id)
  revalidatePath('/admin', 'layout')
  revalidatePath('/admin/orders')
  redirect('/admin/orders')
}
