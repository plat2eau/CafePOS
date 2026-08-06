'use server'

import { revalidatePath } from 'next/cache'
import { parseMenuCategoryForm, toFieldErrors } from '@/features/menu-management/helpers'
import type { MenuCategoryFormState } from '@/features/menu-management/types'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

function ensureManager(role: string | undefined): MenuCategoryFormState | null {
  return role === 'staff'
    ? {
        ok: false,
        message: 'Only owners and admins can manage menu categories.'
      }
    : null
}

export async function createMenuCategoryAction(
  _previousState: MenuCategoryFormState,
  formData: FormData
): Promise<MenuCategoryFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const parsed = parseMenuCategoryForm(formData)

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the category details and try again.'
    }
  }

  const result = await backend.menu.createCategory(parsed.data)

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/menu/categories')

  return { ok: true, message: 'Category created.' }
}

export async function updateMenuCategoryAction(
  _previousState: MenuCategoryFormState,
  formData: FormData
): Promise<MenuCategoryFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const categoryId = String(formData.get('categoryId') ?? '').trim()
  const parsed = parseMenuCategoryForm(formData)

  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: toFieldErrors(parsed.error),
      message: 'Check the category details and try again.'
    }
  }

  const result = await backend.menu.updateCategory({ ...parsed.data, categoryId })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/menu/categories')

  return { ok: true, message: 'Category updated.' }
}

export async function updateMenuCategoryStatusAction(
  _previousState: MenuCategoryFormState,
  formData: FormData
): Promise<MenuCategoryFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const categoryId = String(formData.get('categoryId') ?? '').trim()
  const isActive = formData.get('isActive') === 'true'
  const result = await backend.menu.updateCategoryStatus({ categoryId, isActive })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/menu/categories')

  return { ok: true, message: isActive ? 'Category reactivated.' : 'Category deactivated.' }
}

export async function updateMenuCategoryOrderAction(
  categoryIds: string[]
): Promise<MenuCategoryFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const result = await backend.menu.updateCategoryOrder({ categoryIds })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath('/admin/menu/categories')
  revalidatePath('/admin/menu/items')

  return { ok: true, message: 'Category order updated.' }
}
