import Link from 'next/link'
import { EmptyStateCard } from '@/components/AppCards'
import { Button } from '@/components/ui/button'

type ManagementEmptyStateProps = {
  title: string
  description: string
  actionHref?: string
  actionLabel?: string
}

export function ManagementEmptyState({
  actionHref,
  actionLabel,
  description,
  title
}: ManagementEmptyStateProps) {
  return (
    <EmptyStateCard
      eyebrow="No records"
      title={title}
      description={description}
      actions={
        actionHref && actionLabel ? (
          <Button asChild variant="secondary">
            <Link href={actionHref}>{actionLabel}</Link>
          </Button>
        ) : null
      }
    />
  )
}
