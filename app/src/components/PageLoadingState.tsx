import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { platformBranding } from '@/lib/platform-branding'

type PageLoadingStateProps = {
  eyebrow?: string
  title: string
  description: string
  cardCount?: number
}

type ManagementPageLoadingProps = {
  eyebrow?: string
  cardCount?: number
  grouped?: boolean
  hasSearch?: boolean
  rowCount?: number
}

type FormPageLoadingProps = {
  eyebrow?: string
  fieldCount?: number
}

type ConsolePageLoadingProps = {
  cardCount?: number
  rowCount?: number
}

export default function PageLoadingState({
  eyebrow,
  title,
  description,
  cardCount = 3
}: PageLoadingStateProps) {
  return (
    <main>
      <section className="hero heroShell" aria-busy="true">
        <LoadingHeader eyebrow={eyebrow} />

        <div className="compactGrid">
          {Array.from({ length: cardCount }).map((_, index) => (
            <LoadingSkeletonCard key={index} />
          ))}
        </div>

        <p className="sr-only" aria-live="polite">{title}. {description}</p>
      </section>
    </main>
  )
}

function LoadingHeader({ eyebrow }: { eyebrow?: string }) {
  return (
    <div className="heroHeader compact">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <Skeleton className="h-7 w-[min(420px,88%)] rounded-full" />
      <Skeleton className="h-3.5 w-[min(560px,100%)] rounded-full" />
    </div>
  )
}

function LoadingSkeletonCard() {
  return (
    <SectionCard as="article" aria-hidden="true">
      <Skeleton className="h-3 w-[min(140px,42%)] rounded-full" />
      <Skeleton className="h-4.5 w-[min(280px,72%)] rounded-full" />
      <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
    </SectionCard>
  )
}

function LoadingActionBar() {
  return (
    <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
      <Skeleton className="h-10 w-24 rounded-md" />
      <Skeleton className="h-10 w-20 rounded-md" />
    </div>
  )
}

function LoadingSearchBar() {
  return (
    <div className="rounded-lg border border-border bg-card p-3" aria-hidden="true">
      <Skeleton className="h-10 w-full rounded-md" />
    </div>
  )
}

function LoadingTable({ rowCount = 5 }: { rowCount?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card" aria-hidden="true">
      <div className="grid grid-cols-[48px_minmax(180px,1fr)_160px_120px] gap-3 border-b border-border bg-muted/70 px-3 py-3">
        <Skeleton className="h-4 w-5 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
      {Array.from({ length: rowCount }).map((_, index) => (
        <div
          key={index}
          className="grid grid-cols-[48px_minmax(180px,1fr)_160px_120px] items-center gap-3 border-b border-border px-3 py-3 last:border-b-0"
        >
          <Skeleton className="size-5 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-[min(220px,80%)] rounded-full" />
            <Skeleton className="h-3 w-[min(160px,60%)] rounded-full" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function ManagementPageLoading({
  eyebrow,
  cardCount = 0,
  grouped = false,
  hasSearch = false,
  rowCount = 5
}: ManagementPageLoadingProps) {
  return (
    <main>
      <section className="hero heroShell" aria-busy="true">
        <LoadingHeader eyebrow={eyebrow} />
        {cardCount > 0 ? (
          <div className="compactGrid">
            {Array.from({ length: cardCount }).map((_, index) => (
              <LoadingSkeletonCard key={index} />
            ))}
          </div>
        ) : null}
        <LoadingActionBar />
        {hasSearch ? <LoadingSearchBar /> : null}
        {grouped ? (
          <div className="flex flex-col gap-6">
            {Array.from({ length: 3 }).map((_, index) => (
              <section key={index} className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-6 w-40 rounded-full" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
                <LoadingTable rowCount={index === 0 ? 4 : 3} />
              </section>
            ))}
          </div>
        ) : (
          <LoadingTable rowCount={rowCount} />
        )}
      </section>
    </main>
  )
}

function FormPageLoading({ eyebrow, fieldCount = 8 }: FormPageLoadingProps) {
  return (
    <main>
      <section className="hero heroShell" aria-busy="true">
        <LoadingHeader eyebrow={eyebrow} />
        <SectionCard>
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: fieldCount }).map((_, index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-28 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
                <Skeleton className="h-11 w-full rounded-md" />
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Skeleton className="h-11 w-28 rounded-md" />
          </div>
        </SectionCard>
      </section>
    </main>
  )
}

function ConsolePageLoading({ cardCount = 3, rowCount = 5 }: ConsolePageLoadingProps) {
  return (
    <main>
      <section className="hero heroShell adminSessionsShell" aria-busy="true">
        <LoadingHeader />
        <div className="compactGrid">
          {Array.from({ length: cardCount }).map((_, index) => (
            <LoadingSkeletonCard key={index} />
          ))}
        </div>
        <SectionCard>
          <LoadingTable rowCount={rowCount} />
        </SectionCard>
      </section>
    </main>
  )
}

function GuestTableLoading() {
  return (
    <main>
      <section className="hero heroShell" aria-busy="true">
        <LoadingHeader eyebrow={platformBranding.appName} />
        <div className="rounded-lg border border-border bg-card p-3" aria-hidden="true">
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
        <div className="flex gap-2 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-28 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="grid gap-6">
          {Array.from({ length: 3 }).map((_, sectionIndex) => (
            <section key={sectionIndex} className="flex flex-col gap-3">
              <Skeleton className="h-6 w-40 rounded-full" />
              <div className="contentStack">
                {Array.from({ length: 3 }).map((_, itemIndex) => (
                  <SectionCard key={itemIndex} className="flex flex-col gap-3 p-3">
                    <div className="flex justify-between gap-3">
                      <div className="flex flex-1 flex-col gap-2">
                        <Skeleton className="h-5 w-[min(260px,80%)] rounded-full" />
                        <Skeleton className="h-3.5 w-[min(420px,100%)] rounded-full" />
                      </div>
                      <Skeleton className="h-10 w-20 rounded-full" />
                    </div>
                    <div className="flex justify-between gap-3">
                      <Skeleton className="h-11 w-24 rounded-full" />
                      <Skeleton className="h-11 w-32 rounded-full" />
                    </div>
                  </SectionCard>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </main>
  )
}

export {
  ConsolePageLoading,
  FormPageLoading,
  GuestTableLoading,
  LoadingHeader,
  LoadingSkeletonCard,
  LoadingTable,
  ManagementPageLoading
}
