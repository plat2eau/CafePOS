import { LoadingHeader, LoadingTable } from '@/components/PageLoadingState'
import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'

export default function AdminCafeLoading() {
  return (
    <main>
      <section className="hero heroShell" aria-busy="true">
        <LoadingHeader eyebrow="Cafe access" />
        <SectionCard className="mx-auto w-full max-w-[760px]">
          <div className="flex flex-col gap-3">
            <LoadingTable rowCount={3} />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </SectionCard>
      </section>
    </main>
  )
}
