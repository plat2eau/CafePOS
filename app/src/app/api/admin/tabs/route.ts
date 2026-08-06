import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { withAdminApiSession } from '@/lib/admin-api-session'
import { apiError, backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

export async function GET() {
  return withAdminApiSession(
    async () => NextResponse.json(await backend.tabs.getTabs()),
    {
      message: 'Could not load tabs.',
      code: 'tabs_load_failed',
      context: 'admin.tabs.get'
    }
  )
}

export async function POST(request: Request) {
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
