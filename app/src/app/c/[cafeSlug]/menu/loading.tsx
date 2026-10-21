import { Skeleton } from '@/components/ui/skeleton'
export default function PublicMenuLoading() {
  return <main className="mx-auto max-w-4xl space-y-6 p-6" aria-busy="true" aria-label="Loading menu"><Skeleton className="h-16 w-64" /><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></main>
}
