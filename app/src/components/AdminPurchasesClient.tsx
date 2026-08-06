'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { FlashMessage } from '@/components/ui/flash-message'
import { PurchaseFormDialog } from '@/features/purchases/PurchaseFormDialog'
import { PurchaseLedger } from '@/features/purchases/PurchaseLedger'
import { PurchaseRemoveDialog } from '@/features/purchases/PurchaseRemoveDialog'
import type { AdminPurchasesClientProps } from '@/features/purchases/types'
import { usePurchasesWorkflow } from '@/features/purchases/usePurchasesWorkflow'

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

      <PurchaseLedger
        isLoadingPage={purchases.isLoadingPage}
        pagination={purchases.data.pagination}
        purchases={purchases.data.purchases}
        onCreatePurchase={() => purchases.actions.openCreatePanel('purchase')}
        onEditPurchase={purchases.actions.editPurchase}
        onPageChange={purchases.actions.loadPurchasesPage}
        onRemovePurchase={purchases.setRemovePurchaseTarget}
      />
    </div>
  )
}
