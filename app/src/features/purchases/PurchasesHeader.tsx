import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import type { ActiveCreatePanel } from './types'

type PurchasesHeaderProps = {
  onOpenCreatePanel: (panel: Exclude<ActiveCreatePanel, null>) => void
}

export function PurchasesHeader({ onOpenCreatePanel }: PurchasesHeaderProps) {
  return (
    <div className="adminConsoleHeader">
      <div className="heroHeader compact">
        <h1>Purchases</h1>
        <p className="lead">Record vendor bills, reusable purchase items, and expense history.</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" type="button" aria-label="Open create menu">
            +
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label="Create actions">
          <DropdownMenuItem onSelect={() => onOpenCreatePanel('purchase')}>
            Add purchase
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onOpenCreatePanel('vendor')}>
            Add vendor
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onOpenCreatePanel('item')}>
            Add purchasable item
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
