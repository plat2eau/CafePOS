import { ManagementPageLoading } from '@/components/PageLoadingState'

export default function AdminPurchasesLoading() {
  return <ManagementPageLoading eyebrow="Purchases" cardCount={2} rowCount={5} />
}
