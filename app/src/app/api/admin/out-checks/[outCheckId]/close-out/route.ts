import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    outCheckId: string
  }>
}

export async function POST(_request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 })
  }

  const { outCheckId } = await context.params
  const result = await backend.outChecks.closeOutCheck({ outCheckId })

  if (!result.ok) {
    return NextResponse.json(
      { message: result.message },
      { status: result.status }
    )
  }

  revalidatePath('/admin/sessions')
  revalidatePath('/api/admin/overview')

  return NextResponse.json({
    ok: true,
    message: 'Out check closed.'
  })
}
