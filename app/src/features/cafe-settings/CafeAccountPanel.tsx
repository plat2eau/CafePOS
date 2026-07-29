import type { CafeAccount } from '@cafepos/backend-contract'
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
        <Badge variant={account.subscriptionStatus === 'active' ? 'success' : 'secondary'}>
          {statusLabel}
        </Badge>
      </div>
      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <div>
          <span className="text-sm text-muted-foreground">Current plan</span>
          <strong className="mt-1 block">{planLabel}</strong>
          {account.planCode ? (
            <span className="text-sm text-muted-foreground">{account.planCode}</span>
          ) : null}
        </div>
        <div>
          <span className="text-sm text-muted-foreground">Cafe ID</span>
          <code className="mt-1 block text-sm">{account.cafeId}</code>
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
