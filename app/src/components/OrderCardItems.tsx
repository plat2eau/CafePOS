'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

export type OrderCardItem = {
  id?: string
  name: string
  quantity: number
  total: string
  actions?: React.ReactNode
}

type OrderCardItemsProps = {
  items: OrderCardItem[]
  orderTitle: string
  orderTotal: string
  className?: string
  showInlineTotals?: boolean
}

function OrderCardItems({
  className,
  items,
  orderTitle,
  orderTotal,
  showInlineTotals = true
}: OrderCardItemsProps) {
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)

  function openDialog() {
    setIsDialogOpen(true)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return
    }

    event.preventDefault()
    openDialog()
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <div
        role="button"
        tabIndex={0}
        className={[
          'flex cursor-pointer flex-col divide-y divide-border rounded-lg transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)]',
          className
        ].filter(Boolean).join(' ')}
        aria-label={`View all items for ${orderTitle}`}
        onClick={openDialog}
        onKeyDown={handleKeyDown}
      >
        {items.length === 0 ? (
          <p className="finePrint px-1 py-2">No items</p>
        ) : (
          items.map((item, index) => (
            <div
              key={item.id ?? `${item.name}-${index}`}
              className="flex items-start justify-between gap-3 px-1 py-2 first:pt-0 last:pb-0"
            >
              <span className="min-w-0 flex-1 whitespace-normal break-words leading-5">
                {item.name} x {item.quantity}
              </span>
              <div className="flex shrink-0 items-start gap-2">
                {item.actions ? (
                  <span
                    className="flex items-center gap-2"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    {item.actions}
                  </span>
                ) : null}
                {showInlineTotals ? <strong>{item.total}</strong> : null}
              </div>
            </div>
          ))
        )}
      </div>

      <DialogContent className="w-[min(560px,calc(100vw-24px))]">
        <DialogHeader>
          <DialogTitle>{orderTitle} items</DialogTitle>
          <DialogDescription>
            Total order items: {totalQuantity}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[52vh] overflow-y-auto rounded-xl border border-border">
          {items.length === 0 ? (
            <p className="finePrint p-4">No items</p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {items.map((item, index) => (
                <div
                  key={item.id ?? `${item.name}-${index}`}
                  className="flex items-start justify-between gap-3 p-3"
                >
                  <span className="min-w-0 flex-1 whitespace-normal break-words leading-5">
                    {item.name}
                  </span>
                  <span className="shrink-0 font-semibold">x{item.quantity}</span>
                  <strong className="shrink-0">{item.total}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-2 rounded-xl bg-[var(--card-bg-strong)] p-3">
          <div className="flex items-center justify-between gap-3">
            <span>Total order items</span>
            <strong>{totalQuantity}</strong>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Order total</span>
            <strong>{orderTotal}</strong>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { OrderCardItems }
