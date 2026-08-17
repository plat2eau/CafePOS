import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { ChevronDown, Plus } from 'lucide-react'

type PurchaseCreateMenuProps = {
  onCreatePurchase: () => void
  onCreatePurchaseItem: () => void
  onCreateVendor: () => void
}

export function PurchaseCreateMenu({
  onCreatePurchase,
  onCreatePurchaseItem,
  onCreateVendor
}: PurchaseCreateMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" aria-label="Open purchase add menu">
          <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />
          Add
          <ChevronDown aria-hidden="true" className="size-4" strokeWidth={2.25} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Purchase add actions">
        <DropdownMenuItem onSelect={onCreatePurchase}>
          Add purchase
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCreatePurchaseItem}>
          Add purchasable item
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCreateVendor}>
          Add vendor
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
