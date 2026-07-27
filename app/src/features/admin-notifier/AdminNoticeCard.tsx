import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import type { AdminNotice } from '@/components/AdminLiveSyncProvider'

type AdminNoticeCardProps = {
  notice: AdminNotice
  onDismiss: (id: string) => void
  onOpenSessions: (id: string) => void
}

export function AdminNoticeCard({ notice, onDismiss, onOpenSessions }: AdminNoticeCardProps) {
  return (
    <SectionCard
      as="article"
      className="w-full shadow-[0_18px_40px_rgb(var(--shadow-rgb)/0.18)] backdrop-blur-xl"
      key={notice.id}
      tone="support"
    >
      <p className="eyebrow">{notice.kind === 'order' ? 'New order' : 'Server call'}</p>
      <h2>{notice.title}</h2>
      <p>{notice.message}</p>
      <ActionGroup>
        <Button size="form" className="md:w-auto" type="button" onClick={() => onOpenSessions(notice.id)}>
          Open sessions
        </Button>
        <Button variant="secondary" size="form" className="md:w-auto" type="button" onClick={() => onDismiss(notice.id)}>
          Dismiss
        </Button>
      </ActionGroup>
    </SectionCard>
  )
}
