import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'

type GuestFloatingOrderBarProps = {
  selectedItemCount: number
  previewMode: boolean
  floatingOrderBarRef: RefObject<HTMLDivElement | null>
  onOpenOrderSheet: () => void
}

export function GuestFloatingOrderBar({
  selectedItemCount,
  previewMode,
  floatingOrderBarRef,
  onOpenOrderSheet
}: GuestFloatingOrderBarProps) {
  if (selectedItemCount === 0) {
    return null
  }

  return (
    <div
      ref={floatingOrderBarRef}
      className="guestFloatingOrderBar fixed inset-x-3 bottom-[max(12px,calc(env(safe-area-inset-bottom)+12px))] z-30 mx-auto flex w-[min(720px,calc(100vw-24px))] items-center justify-between gap-3 rounded-[22px] border border-border bg-[var(--panel-strong)] p-3 shadow-[0_16px_32px_rgb(var(--shadow-rgb)/0.12)] backdrop-blur-xl sm:inset-x-5 sm:w-[min(720px,calc(100vw-40px))]"
    >
      <p className="m-0 min-w-0 text-sm font-semibold text-foreground">
        {selectedItemCount} item{selectedItemCount === 1 ? '' : 's'}
      </p>
      <Button
        className="guestFloatingOrderBarButton shrink-0 sm:w-auto"
        size="default"
        type="button"
        disabled={previewMode}
        onClick={onOpenOrderSheet}
      >
        {previewMode ? 'Preview mode' : 'Place order'}
      </Button>
    </div>
  )
}
