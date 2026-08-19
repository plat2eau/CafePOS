import type { CafeAccount } from '@cafepos/backend-contract'
import { CheckCircle2, Circle } from 'lucide-react'

import { Badge } from '@/components/ui/badge'

type CafeOnboardingChecklistProps = {
  onboarding: CafeAccount['onboarding']
}

export function CafeOnboardingChecklist({ onboarding }: CafeOnboardingChecklistProps) {
  return (
    <div className="grid gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="cafe-onboarding-checklist-heading"
          className="text-sm font-extrabold uppercase tracking-[0.08em] text-muted-foreground"
        >
          Onboarding checklist
        </h3>
        <Badge
          variant={onboarding.completedCount === onboarding.totalCount ? 'success' : 'secondary'}
        >
          {onboarding.completedCount}/{onboarding.totalCount}
        </Badge>
      </div>
      <div
        role="list"
        aria-labelledby="cafe-onboarding-checklist-heading"
        className="grid gap-2 sm:grid-cols-2"
      >
        {onboarding.items.map((item) => {
          const Icon = item.completed ? CheckCircle2 : Circle

          return (
            <div
              key={item.key}
              role="listitem"
              aria-label={`${item.label}: ${item.completed ? 'complete' : 'pending'}`}
              className="grid min-h-20 grid-cols-[auto_1fr] gap-3 rounded-[8px] border border-border bg-[var(--card-bg)] p-3"
            >
              <Icon
                className={
                  item.completed ? 'size-5 text-emerald-700' : 'size-5 text-muted-foreground'
                }
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="block font-semibold leading-tight">{item.label}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {item.supportingText}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
