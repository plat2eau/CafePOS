import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

type ManagementRowSelectorProps = {
  ariaLabel: string
  checked: boolean
  onSelect: () => void
  value: string
}

export function ManagementRowSelector({
  ariaLabel,
  checked,
  onSelect,
  value
}: ManagementRowSelectorProps) {
  return (
    <RadioGroup
      value={checked ? value : ''}
      onValueChange={(nextValue) => {
        if (nextValue === value) {
          onSelect()
        }
      }}
      className="place-items-center"
    >
      <RadioGroupItem
        value={value}
        aria-label={ariaLabel}
        className="size-5 border-2 bg-background after:size-2.5"
      />
    </RadioGroup>
  )
}
