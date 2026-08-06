import { ButtonSpinner } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'

type ManagementAvailabilitySwitchProps = {
  checked: boolean
  isPending?: boolean
  label: string
  onCheckedChange: (checked: boolean) => void
}

export function ManagementAvailabilitySwitch({
  checked,
  isPending = false,
  label,
  onCheckedChange
}: ManagementAvailabilitySwitchProps) {
  return (
    <div className="flex min-w-[170px] items-center gap-2">
      <Switch
        checked={checked}
        disabled={isPending}
        aria-label={label}
        aria-busy={isPending}
        onCheckedChange={onCheckedChange}
        thumbChildren={
          isPending ? (
            <ButtonSpinner className="size-3 border-[1.5px] text-background" />
          ) : null
        }
      />
      <span className="text-sm text-muted-foreground">
        {checked ? 'Available' : 'Hidden'}
      </span>
    </div>
  )
}
