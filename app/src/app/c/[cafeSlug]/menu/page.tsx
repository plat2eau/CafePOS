import { notFound } from 'next/navigation'
import { createBackendHttpClient, BackendHttpError } from '@/lib/backend/http/client'
import { PublicMenuView } from '@/features/public-menu/PublicMenuView'

export default async function PublicMenuPage({ params }: { params: Promise<{ cafeSlug: string }> }) {
  const { cafeSlug } = await params
  const menu = await createBackendHttpClient().getPublicMenu(cafeSlug).catch((error: unknown) => {
    if (error instanceof BackendHttpError && error.status === 404) notFound()
    throw error
  })
  return <PublicMenuView menu={menu} />
}
