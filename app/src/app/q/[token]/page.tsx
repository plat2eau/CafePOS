import { notFound, redirect } from 'next/navigation'
import { backend } from '@/lib/backend'
import { BackendHttpError } from '@/lib/backend/http/client'

export default async function TableQrPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const result = await backend.tableSessions.resolveGlobalTableQr(token).catch((error: unknown) => {
    if (error instanceof BackendHttpError && error.status === 404) notFound()
    throw error
  })
  redirect(`/c/${encodeURIComponent(result.cafeSlug)}/table/${encodeURIComponent(result.tableId)}`)
}
