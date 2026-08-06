'use server'

import { revalidatePath } from 'next/cache'
import { parseMenuItemForm, toFieldErrors } from '@/features/menu-management/helpers'
import type { MenuItemFormState } from '@/features/menu-management/types'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

function ensureManager(role: string | undefined): MenuItemFormState | null {
  return role === 'staff'
    ? { ok: false, message: 'Only owners and admins can manage menu items.' }
    : null
}

function revalidateMenuViews() {
  revalidatePath('/admin/menu/items')
  revalidatePath('/table/[tableId]', 'page')
  revalidatePath('/c/[cafeSlug]/table/[tableId]', 'page')
}

export async function createMenuItemAction(
  _previousState: MenuItemFormState,
  formData: FormData
): Promise<MenuItemFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const parsed = parseMenuItemForm(formData)

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the item details and try again.'
    }
  }

  const result = await backend.menu.createItem(parsed.data)

  if (!result.ok) return { ok: false, message: result.message }

  revalidateMenuViews()

  return { ok: true, message: 'Menu item created.' }
}

export async function updateMenuItemAction(
  _previousState: MenuItemFormState,
  formData: FormData
): Promise<MenuItemFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const itemId = String(formData.get('itemId') ?? '').trim()
  const parsed = parseMenuItemForm(formData)

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the item details and try again.'
    }
  }

  const result = await backend.menu.updateItem({ ...parsed.data, itemId })

  if (!result.ok) return { ok: false, message: result.message }

  revalidateMenuViews()

  return { ok: true, message: 'Menu item updated.' }
}

export async function updateMenuItemAvailabilityAction(
  _previousState: MenuItemFormState,
  formData: FormData
): Promise<MenuItemFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const itemId = String(formData.get('itemId') ?? '').trim()
  const isAvailable = formData.get('isAvailable') === 'true'
  const result = await backend.menu.updateItemAvailability({ itemId, isAvailable })

  if (!result.ok) return { ok: false, message: result.message }

  revalidateMenuViews()

  return { ok: true, message: isAvailable ? 'Menu item made available.' : 'Menu item hidden.' }
}

export async function updateMenuItemOrderAction(input: {
  itemIds: string[]
  newCategory?: {
    itemId: string
    categoryId: string
  }
}): Promise<MenuItemFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const result = await backend.menu.updateItemOrder(input)

  if (!result.ok) return { ok: false, message: result.message }

  revalidateMenuViews()

  return { ok: true, message: input.newCategory ? 'Menu item moved.' : 'Menu items sorted.' }
}
