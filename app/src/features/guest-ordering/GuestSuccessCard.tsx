import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'

type GuestSuccessCardProps = {
  guestName: string
  onDismiss: () => void
}

export function GuestSuccessCard({ guestName, onDismiss }: GuestSuccessCardProps) {
  return (
    <SectionCard tone="success">
      <p className="eyebrow">Order placed</p>
      <h2>Your order is in</h2>
      <p>Thanks, {guestName}. The cafe team has received your order and will start preparing it.</p>
      <div className="buttonRow">
        <Button
          className="min-h-12 w-full rounded-full px-4 py-3 md:w-auto"
          type="button"
          onClick={onDismiss}
        >
          Add more items
        </Button>
      </div>
    </SectionCard>
  )
}
