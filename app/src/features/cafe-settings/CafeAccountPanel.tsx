import type { CafeAccount } from '@cafepos/backend-contract'
import { CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SectionCard } from '@/components/ui/section-card'
import { CafeOnboardingChecklist } from '@/features/cafe-settings/CafeOnboardingChecklist'

type CafeAccountPanelProps = {
  account: CafeAccount
}

function formatLimit(limit: number | null) {
  return limit === null ? 'No set limit' : String(limit)
}

function formatDate(value: string | null) {
  if (!value) return null

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value))
}

function getMetricCap(metric: CafeAccount['usage'][number]) {
  if (metric.limit === null) return null
  if (metric.enforcement === 'soft' && metric.blockAt) return metric.blockAt

  return metric.limit
}

function getMetricPercent(metric: CafeAccount['usage'][number]) {
  const cap = getMetricCap(metric)

  if (!cap) return 0

  return Math.min(100, Math.round((metric.used / cap) * 100))
}

function getMetricCaption(metric: CafeAccount['usage'][number]) {
  if (metric.enforcement !== 'soft' || !metric.blockAt) {
    return null
  }

  return `Grace until ${metric.blockAt}`
}

function getFeatureStatus(feature: CafeAccount['features'][number]) {
  if (!feature.enabled) return 'Unavailable'

  return feature.source === 'override' ? 'Override' : 'Included'
}

function getTrialCaption(account: CafeAccount) {
  const trialEndsAt = formatDate(account.trialEndsAt)

  if (!trialEndsAt) return null

  if (account.trialState === 'converted') return 'Converted from trial'
  if (account.trialState === 'expired') return `Trial ended ${trialEndsAt}`
  if (account.trialState === 'expiring') return `Trial ends soon: ${trialEndsAt}`
  if (account.trialState === 'active') return `Trial ends ${trialEndsAt}`

  return null
}

export function CafeAccountPanel({ account }: CafeAccountPanelProps) {
  const planLabel = account.planName ?? account.planCode ?? 'No active plan'
  const statusLabel = account.subscriptionStatus ?? account.cafeStatus
  const periodEndsAt = formatDate(account.currentPeriodEndsAt)
  const trialCaption = getTrialCaption(account)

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
          {trialCaption ? (
            <span className="mt-2 block text-sm font-semibold text-muted-foreground">
              {trialCaption}
            </span>
          ) : null}
        </div>
        <div className="rounded-[14px] bg-[var(--card-bg)] p-4">
          <span className="text-sm text-muted-foreground">Cafe ID</span>
          <code className="mt-1 block break-all text-sm">{account.cafeId}</code>
          {periodEndsAt ? (
            <span className="mt-3 block text-sm font-semibold text-muted-foreground">
              Usage period ends {periodEndsAt}
            </span>
          ) : null}
        </div>
      </div>
      <div className="divide-y divide-border border-t border-border">
        {account.usage.map((metric) => {
          const caption = getMetricCaption(metric)
          const percent = getMetricPercent(metric)

          return (
            <div key={metric.key} className="grid gap-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{metric.label}</span>
                <span className="text-sm text-muted-foreground">
                  {metric.used} / {formatLimit(metric.limit)}
                </span>
              </div>
              {metric.limit === null ? null : (
                <div className="grid gap-1">
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  {caption ? (
                    <span className="text-xs font-medium text-muted-foreground">
                      {caption}
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <CafeOnboardingChecklist onboarding={account.onboarding} />
      {account.features.length > 0 ? (
        <div className="grid gap-3 border-t border-border pt-4">
          <h3 className="text-sm font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            Feature access
          </h3>
          <div className="divide-y divide-border">
            {account.features.map((feature) => (
              <div
                key={feature.key}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <span>{feature.label}</span>
                <Badge variant={feature.enabled ? 'success' : 'muted'}>
                  {getFeatureStatus(feature)}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </SectionCard>
  )
}
