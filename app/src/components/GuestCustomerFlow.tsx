'use client'

import type { ReactNode } from 'react'
import type { PlaceOrderActionState } from '@/features/table-actions/actions'
import GuestOrderHistoryPoller from '@/components/GuestOrderHistoryPoller'
import GuestOrderingExperience from '@/components/GuestOrderingExperience'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { useGuestCustomerTabs } from '@/features/guest-customer-flow/useGuestCustomerTabs'
import type { MenuItem } from '@/features/guest-ordering/types'

type MenuCategory = {
  id: string
  name: string
}

type GuestCustomerFlowProps = {
  tableId: string
  cafeSlug: string
  categories: MenuCategory[]
  items: MenuItem[]
  initialPlaced?: boolean
  initialTab?: string | null
  action: (
    state: PlaceOrderActionState,
    formData: FormData
  ) => Promise<PlaceOrderActionState>
  guestName: string
  previewMode?: boolean
  menuIntro: ReactNode
  serviceRequestWidget: ReactNode
  orderHistory: ReactNode
  paymentTab: ReactNode
}

export default function GuestCustomerFlow({
  tableId,
  cafeSlug,
  categories,
  items,
  initialPlaced = false,
  initialTab = null,
  action,
  guestName,
  previewMode = false,
  menuIntro,
  serviceRequestWidget,
  orderHistory,
  paymentTab
}: GuestCustomerFlowProps) {
  const customerTabs = useGuestCustomerTabs({ initialPlaced, initialTab })

  return (
    <div className="guestCustomerFlow">
      <GuestOrderHistoryPoller
        active
        cafeSlug={cafeSlug}
        tableId={tableId}
      />

      <div className={`guestCustomerTabPanel ${customerTabs.activeTab === 'menu' ? 'isActive' : ''}`}>
        <div className="sectionStack">
          {menuIntro}
          <GuestOrderingExperience
            tableId={tableId}
            cafeSlug={cafeSlug}
            categories={categories}
            items={items}
            action={action}
            guestName={guestName}
            previewMode={previewMode}
            onOrderSuccess={customerTabs.handleOrderSuccess}
          />
        </div>
      </div>

      <div className={`guestCustomerTabPanel ${customerTabs.activeTab === 'orders' ? 'isActive' : ''}`}>
        <div className="sectionStack">
          {customerTabs.hasPlacedOrder ? (
            <SectionCard tone="success">
              <p className="eyebrow">Order placed</p>
              <h2>Your order has been sent</h2>
              <p>The cafe team has your order now. You can check the latest details below.</p>
            </SectionCard>
          ) : null}
          {orderHistory}
        </div>
      </div>

      <div
        className={`guestCustomerTabPanel guestPaymentTabPanel ${customerTabs.activeTab === 'payment' ? 'isActive' : ''}`}
        aria-label="Payment"
      >
        <div className="sectionStack">{paymentTab}</div>
      </div>

      <nav className="guestMobileTabBar" aria-label="Customer sections">
        {customerTabs.tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant="ghost"
            className={`guestMobileTabButton ${customerTabs.activeTab === tab.id ? 'isActive' : ''}`}
            aria-current={customerTabs.activeTab === tab.id ? 'page' : undefined}
            onClick={() => customerTabs.openTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </nav>
      {serviceRequestWidget}
    </div>
  )
}
