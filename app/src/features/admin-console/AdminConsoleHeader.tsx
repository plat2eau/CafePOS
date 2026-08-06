import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

type AdminConsoleHeaderProps = {
  onAddOrder: () => void
}

export function AdminConsoleHeader({ onAddOrder }: AdminConsoleHeaderProps) {
  return (
    <div className="adminConsoleHeader">
      <div className="heroHeader compact">
        <h1>Active sessions</h1>
        <p className="lead">Manage tables, out checks, and orders.</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" type="button" aria-label="Open create menu">
            +
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label="Create actions">
          <DropdownMenuItem onSelect={onAddOrder}>Add order</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
