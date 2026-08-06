'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { CreateTabDialog } from '@/features/admin-tabs/CreateTabDialog'
import { RecordPaymentDialog } from '@/features/admin-tabs/RecordPaymentDialog'
import { TabDetailView } from '@/features/admin-tabs/TabDetailView'
import { TabsListView } from '@/features/admin-tabs/TabsListView'
import type { AdminTabsClientProps } from '@/features/admin-tabs/types'
import { useAdminTabs } from '@/features/admin-tabs/useAdminTabs'
import { FlashMessage } from '@/components/ui/flash-message'

export default function AdminTabsClient(props: AdminTabsClientProps) {
  const tabs = useAdminTabs(props)

  useEffect(() => {
    if (tabs.flash?.tone === 'success') {
      toast.success(tabs.flash.message)
    }
  }, [tabs.flash])

  return (
    <div className="sectionStack">
      {tabs.detail ? (
        <TabDetailView detail={tabs.detail} onOpenPayment={tabs.actions.openPaymentDialog} />
      ) : (
        <TabsListView
          data={tabs.data}
          totalDue={tabs.totalDue}
          onOpenCreate={() => tabs.setIsCreateOpen(true)}
        />
      )}

      {tabs.flash?.tone === 'error' ? (
        <FlashMessage tone={tabs.flash.tone}>{tabs.flash.message}</FlashMessage>
      ) : null}

      <CreateTabDialog
        open={tabs.isCreateOpen}
        isCreating={tabs.isCreating}
        name={tabs.name}
        phone={tabs.phone}
        onOpenChange={tabs.setIsCreateOpen}
        onNameChange={tabs.setName}
        onPhoneChange={tabs.setPhone}
        onSubmit={() => void tabs.actions.createTab()}
      />

      {tabs.detail ? (
        <RecordPaymentDialog
          open={tabs.isPaymentOpen}
          dueCents={tabs.detail.tab.due_cents}
          amount={tabs.paymentAmount}
          isPaying={tabs.isPaying}
          onOpenChange={tabs.setIsPaymentOpen}
          onAmountChange={tabs.setPaymentAmount}
          onSubmit={() => void tabs.actions.recordPayment()}
        />
      ) : null}
    </div>
  )
}
