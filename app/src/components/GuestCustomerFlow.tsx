'use client'

import type { ReactNode } from 'react'
import type { PlaceOrderActionState } from '@/app/table/[tableId]/actions'
import GuestOrderHistoryPoller from '@/components/GuestOrderHistoryPoller'
import GuestOrderingExperience from '@/components/GuestOrderingExperience'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { useGuestCustomerTabs } from '@/features/guest-customer-flow/useGuestCustomerTabs'

type MenuCategory = {
  id: string
  name: string
}

type MenuItem = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  sort_order: number
}

type GuestCustomerFlowProps = {
  tableId: string
  cafeSlug?: string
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
  desktopServicePanel: ReactNode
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
  desktopServicePanel,
  orderHistory,
  paymentTab
}: GuestCustomerFlowProps) {
  const customerTabs = useGuestCustomerTabs({ initialPlaced, initialTab })

  return (
    <div className="guestCustomerFlow">
      <GuestOrderHistoryPoller
        active={customerTabs.activeTab === 'orders'}
        cafeSlug={cafeSlug}
        tableId={tableId}
      />

      <div className={`guestCustomerTabPanel ${customerTabs.activeTab === 'menu' ? 'isActive' : ''}`}>
        <div className="sectionStack">
          {menuIntro}
          <div className="guestDesktopOnly">{desktopServicePanel}</div>
          <GuestOrderingExperience
            tableId={tableId}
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
    </div>
  )
}
