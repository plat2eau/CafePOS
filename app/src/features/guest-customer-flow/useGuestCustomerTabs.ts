import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { getCustomerTab, type CustomerTab } from './types'

type UseGuestCustomerTabsInput = {
  initialPlaced: boolean
  initialTab: string | null
}

export function useGuestCustomerTabs({ initialPlaced, initialTab }: UseGuestCustomerTabsInput) {
  const pathname = usePathname()
  const [activeTab, setActiveTab] = useState<CustomerTab>(() => getCustomerTab(initialTab))
  const [hasPlacedOrder, setHasPlacedOrder] = useState(initialPlaced)
  const tabs = useMemo<Array<{ id: CustomerTab; label: string }>>(
    () => [
      { id: 'menu', label: 'Menu' },
      { id: 'orders', label: 'Past orders' },
      { id: 'payment', label: 'Payment' }
    ],
    []
  )

  useEffect(() => {
    setActiveTab(getCustomerTab(initialTab))
  }, [initialTab])

  useEffect(() => {
    setHasPlacedOrder(initialPlaced)
  }, [initialPlaced])

  useEffect(() => {
    const url = new URL(window.location.href)

    if (activeTab === 'menu') {
      url.searchParams.delete('tab')
    } else {
      url.searchParams.set('tab', activeTab)
    }

    if (hasPlacedOrder) {
      url.searchParams.set('placed', '1')
    } else {
      url.searchParams.delete('placed')
    }

    window.history.replaceState(window.history.state, '', `${pathname}${url.search}${url.hash}`)
  }, [activeTab, hasPlacedOrder, pathname])

  useEffect(() => {
    const handlePopState = () => {
      const url = new URL(window.location.href)
      setActiveTab(getCustomerTab(url.searchParams.get('tab')))
      setHasPlacedOrder(url.searchParams.get('placed') === '1')
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const openTab = useCallback((tab: CustomerTab, placed = false) => {
    setActiveTab(tab)
    setHasPlacedOrder(placed)
  }, [])

  const handleOrderSuccess = useCallback(() => {
    if (window.matchMedia('(max-width: 639px)').matches) {
      openTab('orders', true)
      return true
    }

    return false
  }, [openTab])

  return {
    activeTab,
    handleOrderSuccess,
    hasPlacedOrder,
    openTab,
    tabs
  }
}
