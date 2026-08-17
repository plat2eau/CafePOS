'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { FlashMessage } from '@/components/ui/flash-message'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PurchaseCreateMenu } from '@/features/purchases/PurchaseCreateMenu'
import { PurchaseItemDialog } from '@/features/purchases/PurchaseItemDialog'
import { PurchaseFormDialog } from '@/features/purchases/PurchaseFormDialog'
import { PurchaseLedger } from '@/features/purchases/PurchaseLedger'
import {
  PurchaseItemsManagementTable,
  VendorsManagementTable
} from '@/features/purchases/PurchaseReferenceTables'
import { PurchaseRemoveDialog } from '@/features/purchases/PurchaseRemoveDialog'
import { VendorDialog } from '@/features/purchases/VendorDialog'
import type { AdminPurchasesClientProps } from '@/features/purchases/types'
import { usePurchasesWorkflow } from '@/features/purchases/usePurchasesWorkflow'

const purchaseTabButtonClassName =
  'h-10 rounded-md border border-primary bg-transparent px-4 py-2 text-sm font-medium text-primary shadow-sm transition-[transform,color,background-color,box-shadow] hover:bg-accent hover:text-accent-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:hover:bg-primary/95 data-[state=active]:hover:text-primary-foreground'

export default function AdminPurchasesClient({ initialData }: AdminPurchasesClientProps) {
  const purchases = usePurchasesWorkflow(initialData)

  useEffect(() => {
    if (purchases.flash?.tone === 'success') {
      toast.success(purchases.flash.message)
    }
  }, [purchases.flash])

  return (
    <div className="contentStack">
      {purchases.flash?.tone === 'error' ? (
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

      <PurchaseRemoveDialog
        target={purchases.removePurchaseTarget}
        isRemoving={purchases.isRemovingPurchase}
        onTargetChange={purchases.setRemovePurchaseTarget}
        onConfirm={() => void purchases.removePurchase()}
      />

      <PurchaseItemDialog
        open={purchases.activeCreatePanel === 'item'}
        name={purchases.itemName}
        isAdding={purchases.isAddingItem}
        onClose={purchases.closeCreatePanel}
        onNameChange={purchases.setItemName}
        onSubmit={() => void purchases.actions.addPurchaseItem()}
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

      <Tabs defaultValue="purchases" className="gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0 sm:w-auto">
            <TabsTrigger className={purchaseTabButtonClassName} value="purchases">Purchases</TabsTrigger>
            <TabsTrigger className={purchaseTabButtonClassName} value="items">Purchasable items</TabsTrigger>
            <TabsTrigger className={purchaseTabButtonClassName} value="vendors">Vendors</TabsTrigger>
          </TabsList>
          <PurchaseCreateMenu
            onCreatePurchase={() => purchases.actions.openCreatePanel('purchase')}
            onCreatePurchaseItem={() => purchases.actions.openCreatePanel('item')}
            onCreateVendor={() => purchases.actions.openCreatePanel('vendor')}
          />
        </div>

        <TabsContent value="purchases">
          <PurchaseLedger
            isLoadingPage={purchases.isLoadingPage}
            pagination={purchases.data.pagination}
            purchases={purchases.data.purchases}
            onEditPurchase={purchases.actions.editPurchase}
            onPageChange={purchases.actions.loadPurchasesPage}
            onRemovePurchase={purchases.setRemovePurchaseTarget}
          />
        </TabsContent>

        <TabsContent value="items">
          <PurchaseItemsManagementTable
            pendingToggleKey={purchases.pendingToggleKey}
            purchaseItems={purchases.data.purchaseItems}
            onTogglePurchaseItem={purchases.actions.togglePurchaseItem}
          />
        </TabsContent>

        <TabsContent value="vendors">
          <VendorsManagementTable
            pendingToggleKey={purchases.pendingToggleKey}
            vendors={purchases.data.vendors}
            onToggleVendor={purchases.actions.toggleVendor}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
