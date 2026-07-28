import { LoadingHeader, LoadingSkeletonCard } from '@/components/PageLoadingState'
import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'

export default function AdminTabDetailLoading() {
  return (
    <main>
      <section className="hero heroShell adminSessionsShell" aria-busy="true">
        <LoadingHeader eyebrow="Tab Account" />
        <div className="compactGrid">
          <LoadingSkeletonCard />
          <LoadingSkeletonCard />
          <LoadingSkeletonCard />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, sectionIndex) => (
            <SectionCard key={sectionIndex}>
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-6 w-52 rounded-full" />
              <div className="mt-4 flex flex-col gap-3">
                {Array.from({ length: 4 }).map((_, rowIndex) => (
                  <Skeleton key={rowIndex} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            </SectionCard>
          ))}
        </div>
      </section>
    </main>
  )
}
