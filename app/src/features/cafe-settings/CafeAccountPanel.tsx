import type { CafeAccount } from '@cafepos/backend-contract'
import { CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SectionCard } from '@/components/ui/section-card'

type CafeAccountPanelProps = {
  account: CafeAccount
}

function formatLimit(limit: number | null) {
  return limit === null ? 'No set limit' : String(limit)
}

export function CafeAccountPanel({ account }: CafeAccountPanelProps) {
  const planLabel = account.planName ?? account.planCode ?? 'No active plan'
  const statusLabel = account.subscriptionStatus ?? account.cafeStatus

  return (
    <SectionCard as="section" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Account and plan</h2>
          <p>Owner-only plan status and current resource usage.</p>
        </div>
      </div>
      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <div className="relative overflow-hidden rounded-[14px] border border-[rgb(var(--accent-rgb)/0.34)] bg-[linear-gradient(135deg,rgb(var(--accent-rgb)/0.14),transparent_62%),var(--card-bg-strong)] p-4 shadow-[0_16px_36px_rgb(var(--shadow-rgb)/0.12)] ring-1 ring-inset ring-[rgb(var(--accent-rgb)/0.12)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.08em] text-[var(--accent)]">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Current plan
              </span>
              <strong className="mt-2 block text-2xl font-extrabold leading-tight text-[var(--text)]">
                {planLabel}
              </strong>
            </div>
            <Badge variant={account.subscriptionStatus === 'active' ? 'success' : 'secondary'}>
              {statusLabel}
            </Badge>
          </div>
          {account.planCode ? (
            <span className="mt-2 block text-sm font-semibold text-muted-foreground">
              {account.planCode}
            </span>
          ) : null}
        </div>
        <div className="rounded-[14px] bg-[var(--card-bg)] p-4">
          <span className="text-sm text-muted-foreground">Cafe ID</span>
          <code className="mt-1 block break-all text-sm">{account.cafeId}</code>
        </div>
      </div>
      <div className="divide-y divide-border border-t border-border">
        {account.usage.map((metric) => (
          <div
            key={metric.key}
            className="grid gap-2 py-3 sm:grid-cols-[1fr_auto]"
          >
            <span>{metric.label}</span>
            <span className="text-sm text-muted-foreground">
              {metric.used} / {formatLimit(metric.limit)}
            </span>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}
