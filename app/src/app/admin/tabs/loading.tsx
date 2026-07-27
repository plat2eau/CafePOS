import { LoadingSkeletonCard } from '@/components/PageLoadingState'
import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { SurfaceCard } from '@/components/ui/surface-card'

function LoadingTabCard() {
  return (
    <SurfaceCard className="flex min-w-0 flex-col gap-3" aria-hidden="true">
      <div className="sectionStack compact">
        <Skeleton className="h-3 w-[min(140px,42%)] rounded-full" />
        <Skeleton className="h-4.5 w-[min(280px,72%)] rounded-full" />
        <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
      </div>
      <div className="dialogSummary">
        <div className="sectionStack compact">
          <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
          <Skeleton className="h-4.5 w-[min(280px,72%)] rounded-full" />
          <Skeleton className="h-3 w-[min(140px,42%)] rounded-full" />
        </div>
      </div>
    </SurfaceCard>
  )
}

export default function AdminTabsLoading() {
  return (
    <main>
      <section className="hero heroShell adminSessionsShell" aria-busy="true">
        <div className="sectionStack">
          <div className="adminConsoleHeader">
            <div className="heroHeader compact">
              <p className="eyebrow">Tabs</p>
              <Skeleton className="h-7 w-[min(420px,88%)] rounded-full" />
              <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
            </div>
            <Skeleton className="h-4.5 w-[min(280px,72%)] rounded-full" aria-hidden="true" />
          </div>

          <div className="compactGrid">
            <LoadingSkeletonCard />
            <LoadingSkeletonCard />
          </div>

          <SectionCard>
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <LoadingTabCard key={index} />
              ))}
            </div>
          </SectionCard>

          <div className="inline-flex items-center gap-2.5 font-semibold text-[var(--muted)]" aria-live="polite">
            <Skeleton className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            Loading customer tabs
          </div>
        </div>
      </section>
    </main>
  )
}
