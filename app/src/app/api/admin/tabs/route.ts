import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

export async function GET() {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  try {
    return NextResponse.json(await backend.tabs.getTabs())
  } catch (error) {
    return apiError('Could not load tabs.', 500, {
      code: 'tabs_load_failed',
      context: 'admin.tabs.get',
      cause: error
    })
  }
}

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const body = (await request.json().catch(() => null)) as
    | {
        name?: string
        phone?: string
      }
    | null
  const name = body?.name?.trim() ?? ''
  const phone = normalizePhone(body?.phone ?? '')

  if (!name) {
    return apiError('Enter a tab account name.', 400, { code: 'tab_name_required' })
  }

  if (!/^\d{10}$/.test(phone)) {
    return apiError('Enter a valid 10-digit phone number.', 400, { code: 'tab_phone_invalid' })
  }

  const result = await backend.tabs.createTab({
    name,
    phone
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/tabs')

  return NextResponse.json({
    ok: true,
    tab: result.tab,
    message: 'Tab account created.'
  })
}
