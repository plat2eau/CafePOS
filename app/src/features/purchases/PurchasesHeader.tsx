import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'
import type { ActiveCreatePanel } from './types'

type PurchasesHeaderProps = {
  createMenuRef: RefObject<HTMLDivElement | null>
  createMenuId: string
  isCreateMenuOpen: boolean
  onToggleCreateMenu: () => void
  onOpenCreatePanel: (panel: Exclude<ActiveCreatePanel, null>) => void
}

export function PurchasesHeader({
  createMenuRef,
  createMenuId,
  isCreateMenuOpen,
  onToggleCreateMenu,
  onOpenCreatePanel
}: PurchasesHeaderProps) {
  return (
    <div className="adminConsoleHeader">
      <div className="heroHeader compact">
        <h1>Purchases</h1>
        <p className="lead">Record vendor bills, reusable purchase items, and expense history.</p>
      </div>
      <div className="adminCreateMenu" ref={createMenuRef}>
        <Button
          size="icon"
          type="button"
          aria-label="Open create menu"
          aria-haspopup="menu"
          aria-expanded={isCreateMenuOpen}
          aria-controls={createMenuId}
          onClick={onToggleCreateMenu}
        >
          +
        </Button>
        {isCreateMenuOpen ? (
          <div className="adminCreateMenuPanel" id={createMenuId} role="menu" aria-label="Create actions">
            <button className="adminCreateMenuItem" type="button" role="menuitem" onClick={() => onOpenCreatePanel('purchase')}>
              Add purchase
            </button>
            <button className="adminCreateMenuItem" type="button" role="menuitem" onClick={() => onOpenCreatePanel('vendor')}>
              Add vendor
            </button>
            <button className="adminCreateMenuItem" type="button" role="menuitem" onClick={() => onOpenCreatePanel('item')}>
              Add item
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

