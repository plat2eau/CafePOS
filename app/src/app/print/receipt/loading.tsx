import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'

export default function ReceiptPrintLoading() {
  return (
    <main aria-busy="true">
      <SectionCard className="mx-auto mt-6 w-full max-w-[420px]">
        <Skeleton className="mx-auto h-5 w-44 rounded-full" />
        <Skeleton className="mx-auto h-3 w-32 rounded-full" />
        <div className="mt-5 flex flex-col gap-3">
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full rounded-md" />
          ))}
        </div>
        <Skeleton className="mt-5 h-12 w-full rounded-md" />
      </SectionCard>
    </main>
  )
}
