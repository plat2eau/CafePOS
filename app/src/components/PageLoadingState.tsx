import { SectionCard } from '@/components/ui/section-card'
import { Skeleton } from '@/components/ui/skeleton'

type PageLoadingStateProps = {
  eyebrow?: string
  title: string
  description: string
  cardCount?: number
}

export default function PageLoadingState({
  eyebrow,
  title,
  description,
  cardCount = 3
}: PageLoadingStateProps) {
  return (
    <main>
      <section className="hero heroShell">
        <div className="heroHeader compact">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <Skeleton className="h-7 w-[min(420px,88%)] rounded-full" />
          <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
          <p className="text-[var(--muted)]">{description}</p>
        </div>

        <div className="compactGrid">
          {Array.from({ length: cardCount }).map((_, index) => (
            <LoadingSkeletonCard key={index} />
          ))}
        </div>

        <div className="inline-flex items-center gap-2.5 font-semibold text-[var(--muted)]" aria-live="polite">
          <Skeleton className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
          {title}
        </div>
      </section>
    </main>
  )
}

function LoadingSkeletonCard() {
  return (
    <SectionCard as="article">
      <Skeleton className="h-3 w-[min(140px,42%)] rounded-full" />
      <Skeleton className="h-4.5 w-[min(280px,72%)] rounded-full" />
      <Skeleton className="h-3.5 w-[min(520px,100%)] rounded-full" />
    </SectionCard>
  )
}

export { LoadingSkeletonCard }
