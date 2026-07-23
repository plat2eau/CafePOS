import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'

type AdminConsoleHeaderProps = {
  createMenuRef: RefObject<HTMLDivElement | null>
  createMenuId: string
  isCreateMenuOpen: boolean
  onCreateMenuToggle: () => void
  onAddOrder: () => void
}

export function AdminConsoleHeader({
  createMenuRef,
  createMenuId,
  isCreateMenuOpen,
  onCreateMenuToggle,
  onAddOrder
}: AdminConsoleHeaderProps) {
  return (
    <div className="adminConsoleHeader">
      <div className="heroHeader compact">
        <h1>Active sessions</h1>
        <p className="lead">Manage tables, out checks, and orders.</p>
      </div>
      <div className="adminCreateMenu" ref={createMenuRef}>
        <Button
          size="icon"
          type="button"
          aria-label="Open create menu"
          aria-haspopup="menu"
          aria-expanded={isCreateMenuOpen}
          aria-controls={createMenuId}
          onClick={onCreateMenuToggle}
        >
          +
        </Button>
        {isCreateMenuOpen ? (
          <div className="adminCreateMenuPanel" id={createMenuId} role="menu" aria-label="Create actions">
            <button
              className="adminCreateMenuItem"
              type="button"
              role="menuitem"
              onClick={onAddOrder}
            >
              Add order
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

