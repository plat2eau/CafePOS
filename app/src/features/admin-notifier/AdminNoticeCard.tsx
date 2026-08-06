import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import type { AdminNotice } from '@/components/AdminLiveSyncProvider'
import { X } from 'lucide-react'

type AdminNoticeCardProps = {
  notice: AdminNotice
  onDismiss: (id: string) => void
  onGoToOrders: (id: string) => void
  showGoToOrders: boolean
}

export function AdminNoticeCard({
  notice,
  onDismiss,
  onGoToOrders,
  showGoToOrders
}: AdminNoticeCardProps) {
  return (
    <SectionCard
      as="article"
      className="relative w-full pr-14 shadow-[0_18px_40px_rgb(var(--shadow-rgb)/0.18)] backdrop-blur-xl"
      key={notice.id}
      tone="support"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-3 top-3 size-8 rounded-full border border-border bg-[var(--card-bg-strong)] text-muted-foreground shadow-sm hover:bg-accent hover:text-accent-foreground"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(notice.id)}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
      <p className="eyebrow">{notice.kind === 'order' ? 'New order' : 'Server call'}</p>
      <h2>{notice.title}</h2>
      <p>{notice.message}</p>
      {showGoToOrders ? (
        <ActionGroup>
          <Button size="form" className="md:w-auto" type="button" onClick={() => onGoToOrders(notice.id)}>
            Go to orders
          </Button>
        </ActionGroup>
      ) : null}
    </SectionCard>
  )
}
