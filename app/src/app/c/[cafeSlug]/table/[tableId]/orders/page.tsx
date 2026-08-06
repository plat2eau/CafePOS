import { redirect } from 'next/navigation'

type TenantTableOrdersPageProps = {
  params: Promise<{
    cafeSlug: string
    tableId: string
  }>
  searchParams: Promise<{
    placed?: string
  }>
}

export default async function TenantTableOrdersPage({
  params,
  searchParams
}: TenantTableOrdersPageProps) {
  const { cafeSlug, tableId } = await params
  const { placed } = await searchParams

  redirect(`/c/${cafeSlug}/table/${tableId}?tab=orders${placed === '1' ? '&placed=1' : ''}`)
}
