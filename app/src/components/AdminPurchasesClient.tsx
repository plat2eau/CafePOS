'use client'

import { FlashMessage } from '@/components/ui/flash-message'
import { PurchaseAdminPanels } from '@/features/purchases/PurchaseAdminPanels'
import { PurchaseFormDialog } from '@/features/purchases/PurchaseFormDialog'
import { PurchaseItemDialog } from '@/features/purchases/PurchaseItemDialog'
import { PurchaseLedger } from '@/features/purchases/PurchaseLedger'
import { PurchaseRemoveDialog } from '@/features/purchases/PurchaseRemoveDialog'
import { PurchasesHeader } from '@/features/purchases/PurchasesHeader'
import type { AdminPurchasesClientProps } from '@/features/purchases/types'
import { usePurchasesWorkflow } from '@/features/purchases/usePurchasesWorkflow'
import { VendorDialog } from '@/features/purchases/VendorDialog'

export default function AdminPurchasesClient({ initialData }: AdminPurchasesClientProps) {
  const purchases = usePurchasesWorkflow(initialData)

  return (
    <div className="stack">
      <PurchasesHeader
        createMenuId={purchases.createMenuId}
        createMenuRef={purchases.createMenuRef}
        isCreateMenuOpen={purchases.isCreateMenuOpen}
        onToggleCreateMenu={() => purchases.setIsCreateMenuOpen((current) => !current)}
        onOpenCreatePanel={purchases.actions.openCreatePanel}
      />

      {purchases.flash ? (
        <FlashMessage tone={purchases.flash.tone}>
          {purchases.flash.message}
        </FlashMessage>
      ) : null}

      <PurchaseFormDialog
        open={purchases.showPurchaseForm}
        draft={purchases.draft}
        activeVendors={purchases.activeVendors}
        activePurchaseItems={purchases.activePurchaseItems}
        totals={purchases.draftTotals}
        isSaving={purchases.isSavingPurchase}
        onClose={purchases.closePurchaseForm}
        onDraftChange={purchases.updateDraft}
        onLineChange={purchases.updateLine}
        onAddLine={purchases.actions.addLine}
        onRemoveLine={purchases.actions.removeLine}
        onSave={() => void purchases.actions.savePurchase()}
      />

      <VendorDialog
        open={purchases.activeCreatePanel === 'vendor'}
        name={purchases.vendorName}
        phone={purchases.vendorPhone}
        address={purchases.vendorAddress}
        isAdding={purchases.isAddingVendor}
        onClose={purchases.closeCreatePanel}
        onNameChange={purchases.setVendorName}
        onPhoneChange={purchases.setVendorPhone}
        onAddressChange={purchases.setVendorAddress}
        onSubmit={() => void purchases.actions.addVendor()}
      />

      <PurchaseItemDialog
        open={purchases.activeCreatePanel === 'item'}
        name={purchases.itemName}
        isAdding={purchases.isAddingItem}
        onClose={purchases.closeCreatePanel}
        onNameChange={purchases.setItemName}
        onSubmit={() => void purchases.actions.addPurchaseItem()}
      />

      <PurchaseRemoveDialog
        target={purchases.removePurchaseTarget}
        isRemoving={purchases.isRemovingPurchase}
        onTargetChange={purchases.setRemovePurchaseTarget}
        onConfirm={() => void purchases.removePurchase()}
      />

      <PurchaseLedger
        purchases={purchases.data.purchases}
        onEditPurchase={purchases.actions.editPurchase}
        onRemovePurchase={purchases.setRemovePurchaseTarget}
      />

      <PurchaseAdminPanels
        vendors={purchases.data.vendors}
        purchaseItems={purchases.data.purchaseItems}
        pendingToggleKey={purchases.pendingToggleKey}
        onToggleVendor={(vendor) => void purchases.actions.toggleVendor(vendor)}
        onTogglePurchaseItem={(purchaseItem) => void purchases.actions.togglePurchaseItem(purchaseItem)}
      />
    </div>
  )
}
