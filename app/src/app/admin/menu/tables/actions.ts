'use server'

import { revalidatePath } from 'next/cache'
import { parseTableForm, toFieldErrors } from '@/features/table-management/helpers'
import type { TableFormState } from '@/features/table-management/types'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

const tablesPath = '/admin/menu/tables'

function ensureManager(role: string | undefined): TableFormState | null {
  return role === 'staff'
    ? { ok: false, message: 'Only owners and admins can manage tables.' }
    : null
}

export async function createTableAction(
  _previousState: TableFormState,
  formData: FormData
): Promise<TableFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const parsed = parseTableForm(formData)

  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error), message: 'Check the table details.' }
  }

  const result = await backend.menu.createTable(parsed.data)

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath(tablesPath)
  revalidatePath('/admin/tables')

  return { ok: true, message: 'Table created.' }
}

export async function updateTableAction(
  _previousState: TableFormState,
  formData: FormData
): Promise<TableFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const tableId = String(formData.get('tableId') ?? '').trim()
  const parsed = parseTableForm(formData)

  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error), message: 'Check the table details.' }
  }

  const result = await backend.menu.updateTable({ ...parsed.data, tableId })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath(tablesPath)
  revalidatePath('/admin/tables')

  return { ok: true, message: 'Table updated.' }
}

export async function updateTableStatusAction(
  _previousState: TableFormState,
  formData: FormData
): Promise<TableFormState> {
  const auth = await requireAdminAuth()
  const denied = ensureManager(auth.activeCafe?.role)

  if (denied) return denied

  const tableId = String(formData.get('tableId') ?? '').trim()
  const isActive = formData.get('isActive') === 'true'
  const result = await backend.menu.updateTableStatus({ tableId, isActive })

  if (!result.ok) return { ok: false, message: result.message }

  revalidatePath(tablesPath)
  revalidatePath('/admin/tables')

  return { ok: true, message: isActive ? 'Table reactivated.' : 'Table deactivated.' }
}
