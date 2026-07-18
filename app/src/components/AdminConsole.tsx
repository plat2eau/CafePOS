'use client'

import Link from 'next/link'
import { Fragment } from 'react'
import type { SyntheticEvent } from 'react'
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { EmptyStateCard, OrderCard, ServiceRequestCard } from '@/components/AppCards'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'
import SearchBar from '@/components/SearchBar'
import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FlashMessage } from '@/components/ui/flash-message'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import { Textarea } from '@/components/ui/textarea'
import { searchMenuItems } from '@/lib/menu-search'
import { buildKotPayloadForOrders } from '@/lib/kot-print'
import { buildReceiptPayloadForOrders } from '@/lib/receipt-print'
import { apiFetch } from '@/lib/api-client'
import { fetchAdminTabsData } from '@/lib/admin-api-client'
import type {
  AdminMenuCategory,
  AdminMenuItem,
  AdminOrder,
  AdminOutCheck,
  AdminOverviewData,
  AdminTabsData,
  AdminTableOption
} from '@/lib/admin-data'
import type { Database } from '@/lib/database.types'

type AdminConsoleProps = {
  menuCategories: AdminMenuCategory[]
  menuItems: AdminMenuItem[]
  tables: AdminTableOption[]
}

type FlashState = {
  tone: 'success' | 'error'
  message: string
}

type OrderType = 'table' | 'out'
type OrderStatus = Database['public']['Tables']['orders']['Row']['status']
type OrderItemMutationAction = 'decrement' | 'remove'
type DiscountMode = 'percentage' | 'amount'

const orderStatuses: OrderStatus[] = ['placed', 'preparing', 'served', 'cancelled']

type Portion = 'half' | 'full'

type CustomOrderItemDraft = {
  id: string
  name: string
  unitPriceCents: number
  quantity: number
}

type RemoveOrderItemTarget = {
  orderId: string
  itemId: string
  itemName: string
  cancelsOrder: boolean
}

type ClearTargetSnapshot = {
  tableId: string
  tableLabel: string
  sessionId: string
  guestName: string
  guestPhone: string | null
  orders: AdminOrder[]
}

type SettlementTarget = {
  kind: 'table' | 'outCheck'
  id: string
  label: string
  guestName: string
  guestPhone: string | null
  orders: AdminOrder[]
}

function buildQuantityKey(itemId: string, portion?: Portion | null) {
  return portion ? `${itemId}::${portion}` : itemId
}

function isPortionEnabled(item: Pick<AdminMenuItem, 'half_price_cents' | 'full_price_cents'>) {
  return (item.half_price_cents ?? 0) > 0 && (item.full_price_cents ?? 0) > 0
}

function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function isBillableOrder(order: Pick<AdminOrder, 'status'>) {
  return order.status !== 'cancelled'
}

function parsePriceToCents(value: string) {
  const normalized = value.trim().replace(/,/g, '')
  if (!normalized) return null

  const numberValue = Number.parseFloat(normalized)
  if (!Number.isFinite(numberValue) || numberValue < 0) return null

  return Math.round(numberValue * 100)
}

function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

function createLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `custom-${Math.random().toString(16).slice(2)}-${Date.now()}`
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short'
  }).format(new Date(value))
}

function formatOrderIdentity(name: string, phone: string | null) {
  return phone?.trim() ? `${name} (${phone})` : name
}

export default function AdminConsole({
  menuCategories,
  menuItems,
  tables
}: AdminConsoleProps) {
  const router = useRouter()
  const { overview: data, refreshOverview, setOverview: setData } = useAdminLiveSync()
  const [flash, setFlash] = useState<FlashState | null>(null)
  const [expandedTableId, setExpandedTableId] = useState<string | null>(null)
  const [expandedOutCheckId, setExpandedOutCheckId] = useState<string | null>(null)
  const [isAddOrderDialogOpen, setIsAddOrderDialogOpen] = useState(false)
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false)
  const [openTableMenuId, setOpenTableMenuId] = useState<string | null>(null)
  const [openOutCheckMenuId, setOpenOutCheckMenuId] = useState<string | null>(null)
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)
  const [orderType, setOrderType] = useState<OrderType>(tables.length > 0 ? 'table' : 'out')
  const [selectedTableId, setSelectedTableId] = useState(tables[0]?.id ?? '')
  const [customerName, setCustomerName] = useState('Guest')
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedOutCheckId, setSelectedOutCheckId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [note, setNote] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [customItems, setCustomItems] = useState<CustomOrderItemDraft[]>([])
  const [customItemName, setCustomItemName] = useState('')
  const [customItemPrice, setCustomItemPrice] = useState('')
  const [pendingStatusKey, setPendingStatusKey] = useState<string | null>(null)
  const [clearTargetTableId, setClearTargetTableId] = useState<string | null>(null)
  const [clearTargetSnapshot, setClearTargetSnapshot] = useState<ClearTargetSnapshot | null>(null)
  const [isClearingTable, setIsClearingTable] = useState(false)
  const [isOpeningReceipt, setIsOpeningReceipt] = useState(false)
  const [pendingKotTableId, setPendingKotTableId] = useState<string | null>(null)
  const [kotDialogTableId, setKotDialogTableId] = useState<string | null>(null)
  const [kotLaunchMessage, setKotLaunchMessage] = useState<string | null>(null)
  const [kotPrintFrameUrl, setKotPrintFrameUrl] = useState<string | null>(null)
  const [receiptLaunchMessage, setReceiptLaunchMessage] = useState<string | null>(null)
  const [receiptPrintFrameUrl, setReceiptPrintFrameUrl] = useState<string | null>(null)
  const [isTableTransferDialogOpen, setIsTableTransferDialogOpen] = useState(false)
  const [tabSearchQuery, setTabSearchQuery] = useState('')
  const [isCreatingInlineTab, setIsCreatingInlineTab] = useState(false)
  const [inlineTabName, setInlineTabName] = useState('')
  const [inlineTabPhone, setInlineTabPhone] = useState('')
  const [discountMode, setDiscountMode] = useState<DiscountMode>('percentage')
  const [discountPercentage, setDiscountPercentage] = useState('')
  const [pendingReceiptOutCheckId, setPendingReceiptOutCheckId] = useState<string | null>(null)
  const [closeTargetOutCheckId, setCloseTargetOutCheckId] = useState<string | null>(null)
  const [isClosingOutCheck, setIsClosingOutCheck] = useState(false)
  const [tabsData, setTabsData] = useState<AdminTabsData | null>(null)
  const [selectedTabAccountId, setSelectedTabAccountId] = useState('')
  const [isLoadingTabs, setIsLoadingTabs] = useState(false)
  const [isTransferringToTab, setIsTransferringToTab] = useState(false)
  const [pendingOrderItemIds, setPendingOrderItemIds] = useState<string[]>([])
  const [removeOrderItemTarget, setRemoveOrderItemTarget] = useState<RemoveOrderItemTarget | null>(null)
  const activeOrdersCarouselRef = useRef<HTMLDivElement | null>(null)
  const createMenuRef = useRef<HTMLDivElement | null>(null)
  const tableMenuRef = useRef<HTMLDivElement | null>(null)
  const outCheckMenuRef = useRef<HTMLDivElement | null>(null)
  const adminMenuResultsRef = useRef<HTMLDivElement | null>(null)
  const adminNavigatorInnerRef = useRef<HTMLDivElement | null>(null)
  const lastNavigatorScrollIdRef = useRef<string | null>(null)
  const createMenuId = useId()
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const normalizedSearchQuery = deferredSearchQuery.trim().toLowerCase()
  const categoryNameById = useMemo(
    () => new Map(menuCategories.map((category) => [category.id, category.name])),
    [menuCategories]
  )

  useEffect(() => {
    if (!isCreateMenuOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (!createMenuRef.current?.contains(event.target as Node)) {
        setIsCreateMenuOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsCreateMenuOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isCreateMenuOpen])

  useEffect(() => {
    if (!openTableMenuId) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (!tableMenuRef.current?.contains(event.target as Node)) {
        setOpenTableMenuId(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenTableMenuId(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openTableMenuId])

  useEffect(() => {
    if (!openOutCheckMenuId) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (!outCheckMenuRef.current?.contains(event.target as Node)) {
        setOpenOutCheckMenuId(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenOutCheckMenuId(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openOutCheckMenuId])

  useEffect(() => {
    const shouldLoadTabs = Boolean(clearTargetTableId || closeTargetOutCheckId)

    if (!shouldLoadTabs || tabsData) {
      return
    }

    let cancelled = false
    const activeClearSession = clearTargetTableId
      ? data.sessions.find((session) => session.table_id === clearTargetTableId)
      : null
    const activeOutCheck = closeTargetOutCheckId
      ? data.outChecks.find((outCheck) => outCheck.id === closeTargetOutCheckId)
      : null
    const activeClearPhone = normalizePhone(activeClearSession?.guest_phone ?? activeOutCheck?.customer_phone ?? '')
    setIsLoadingTabs(true)

    async function loadTabs() {
      const nextTabsData = await fetchAdminTabsData()

      if (cancelled) {
        return
      }

      if (nextTabsData) {
        setTabsData(nextTabsData)
        setSelectedTabAccountId((current) => {
          if (current && nextTabsData.tabs.some((tab) => tab.id === current)) {
            return current
          }

          const matchingPhoneTab = activeClearPhone
            ? nextTabsData.tabs.find((tab) => tab.phone === activeClearPhone)
            : null

          return matchingPhoneTab?.id || nextTabsData.tabs[0]?.id || ''
        })
      }

      setIsLoadingTabs(false)
    }

    void loadTabs()

    return () => {
      cancelled = true
    }
  }, [clearTargetTableId, closeTargetOutCheckId, data.outChecks, data.sessions, tabsData])

  useEffect(() => {
    if (!clearTargetTableId && !closeTargetOutCheckId) {
      return
    }

    const activeOutCheck = closeTargetOutCheckId
      ? data.outChecks.find((outCheck) => outCheck.id === closeTargetOutCheckId)
      : null
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
    setInlineTabName(clearTargetSnapshot?.guestName ?? activeOutCheck?.customer_name ?? '')
    setInlineTabPhone(normalizePhone(clearTargetSnapshot?.guestPhone ?? activeOutCheck?.customer_phone ?? ''))
  }, [clearTargetTableId, closeTargetOutCheckId, clearTargetSnapshot, data.outChecks])

  useEffect(() => {
    setOrderType((current) => (current === 'table' && tables.length === 0 ? 'out' : current))
    setSelectedTableId((current) =>
      tables.some((table) => table.id === current)
        ? current
        : tables[0]?.id ?? ''
    )
  }, [tables])

  useEffect(() => {
    if (expandedTableId && !data.sessions.some((session) => session.table_id === expandedTableId)) {
      setExpandedTableId(null)
    }

    if (
      clearTargetTableId &&
      !clearTargetSnapshot &&
      !data.sessions.some((session) => session.table_id === clearTargetTableId)
    ) {
      setClearTargetTableId(null)
      setDiscountPercentage('')
      setDiscountMode('percentage')
    }

    if (selectedOutCheckId && !data.outChecks.some((outCheck) => outCheck.id === selectedOutCheckId)) {
      setSelectedOutCheckId(null)
      setCustomerName('Guest')
      setCustomerPhone('')
    }

    if (expandedOutCheckId && !data.outChecks.some((outCheck) => outCheck.id === expandedOutCheckId)) {
      setExpandedOutCheckId(null)
    }

    if (openOutCheckMenuId && !data.outChecks.some((outCheck) => outCheck.id === openOutCheckMenuId)) {
      setOpenOutCheckMenuId(null)
    }
  }, [
    clearTargetTableId,
    clearTargetSnapshot,
    data.outChecks,
    data.sessions,
    expandedOutCheckId,
    expandedTableId,
    openOutCheckMenuId,
    selectedOutCheckId
  ])

  const ordersByTable = useMemo(() => {
    const map = new Map<string, AdminOrder[]>()

    for (const order of data.orders) {
      if (!order.table_id) {
        continue
      }

      const list = map.get(order.table_id)
      if (list) {
        list.push(order)
      } else {
        map.set(order.table_id, [order])
      }
    }

    return map
  }, [data.orders])

  const activeOrders = useMemo(
    () => data.orders.filter((order) => order.status === 'placed' || order.status === 'preparing'),
    [data.orders]
  )

  const serviceRequestsByTable = useMemo(() => {
    const map = new Map<string, AdminOverviewData['serviceRequests']>()

    for (const request of data.serviceRequests) {
      const list = map.get(request.table_id)
      if (list) {
        list.push(request)
      } else {
        map.set(request.table_id, [request])
      }
    }

    return map
  }, [data.serviceRequests])

  const tableLabelById = useMemo(
    () => new Map(tables.map((table) => [table.id, table.label])),
    [tables]
  )

  const filteredMenuItems = useMemo(() => {
    return searchMenuItems(menuItems, deferredSearchQuery, categoryNameById)
  }, [categoryNameById, deferredSearchQuery, menuItems])

  const filteredMenuCategoryIds = useMemo(
    () => new Set(filteredMenuItems.map((item) => item.category_id)),
    [filteredMenuItems]
  )

  const menuCategorySections = useMemo(
    () =>
      menuCategories
        .filter((category) => filteredMenuCategoryIds.has(category.id))
        .map((category) => ({
          ...category,
          anchorId: `admin-menu-category-${category.id}`
        })),
    [filteredMenuCategoryIds, menuCategories]
  )

  const filteredMenuItemsByCategory = useMemo(() => {
    const map = new Map<string, AdminMenuItem[]>(
      menuCategorySections.map((category) => [category.id, []])
    )

    for (const item of filteredMenuItems) {
      const list = map.get(item.category_id)
      if (list) {
        list.push(item)
      } else {
        map.set(item.category_id, [item])
      }
    }

    return map
  }, [filteredMenuItems, menuCategorySections])

  const [activeMenuCategoryId, setActiveMenuCategoryId] = useState(menuCategorySections[0]?.id ?? '')

  const selectedItems = useMemo(
    () =>
      menuItems.flatMap((item) => {
        if (!isPortionEnabled(item)) {
          const quantity = quantities[buildQuantityKey(item.id)] ?? 0
          return quantity > 0
            ? [
              {
                key: buildQuantityKey(item.id),
                itemId: item.id,
                portion: null as Portion | null,
                name: item.name,
                unitPriceCents: item.price_cents,
                quantity
              }
            ]
            : []
        }

        const halfQuantity = quantities[buildQuantityKey(item.id, 'half')] ?? 0
        const fullQuantity = quantities[buildQuantityKey(item.id, 'full')] ?? 0
        const result: Array<{
          key: string
          itemId: string
          portion: Portion | null
          name: string
          unitPriceCents: number
          quantity: number
        }> = []

        if (halfQuantity > 0) {
          result.push({
            key: buildQuantityKey(item.id, 'half'),
            itemId: item.id,
            portion: 'half',
            name: `${item.name} (Half)`,
            unitPriceCents: item.half_price_cents ?? 0,
            quantity: halfQuantity
          })
        }

        if (fullQuantity > 0) {
          result.push({
            key: buildQuantityKey(item.id, 'full'),
            itemId: item.id,
            portion: 'full',
            name: `${item.name} (Full)`,
            unitPriceCents: item.full_price_cents ?? 0,
            quantity: fullQuantity
          })
        }

        return result
      }),
    [menuItems, quantities]
  )

  const normalizedCustomItems = useMemo(
    () =>
      customItems
        .map((item) => ({
          ...item,
          name: item.name.trim()
        }))
        .filter(
          (item) =>
            item.name &&
            Number.isInteger(item.unitPriceCents) &&
            item.unitPriceCents > 0 &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0
        ),
    [customItems]
  )

  const totalCents = useMemo(
    () =>
      selectedItems.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0) +
      normalizedCustomItems.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0),
    [normalizedCustomItems, selectedItems]
  )

  const hasAnyOrderItems = selectedItems.length > 0 || normalizedCustomItems.length > 0

  const selectedSession = data.sessions.find((session) => session.table_id === selectedTableId) ?? null
  const selectedTable = tables.find((table) => table.id === selectedTableId) ?? null
  const selectedOutCheck =
    data.outChecks.find((outCheck) => outCheck.id === selectedOutCheckId) ?? null
  const closeTargetOutCheck =
    data.outChecks.find((outCheck) => outCheck.id === closeTargetOutCheckId) ?? null
  const clearTargetSession =
    data.sessions.find((session) => session.table_id === clearTargetTableId) ?? null
  const clearTargetSnapshotForTable =
    clearTargetSnapshot && clearTargetSnapshot.tableId === clearTargetTableId ? clearTargetSnapshot : null
  const activeClearTarget = clearTargetSession
    ? {
      tableId: clearTargetSession.table_id,
      tableLabel: clearTargetTableId
        ? tableLabelById.get(clearTargetTableId) ?? `Table ${clearTargetTableId}`
        : '',
      sessionId: clearTargetSession.id,
      guestName: clearTargetSession.guest_name,
      guestPhone: clearTargetSession.guest_phone
    }
    : clearTargetSnapshotForTable
  const liveClearTargetOrders = clearTargetTableId ? ordersByTable.get(clearTargetTableId) ?? [] : []
  const clearTargetOrders =
    liveClearTargetOrders.length > 0 ? liveClearTargetOrders : clearTargetSnapshotForTable?.orders ?? []
  const clearTargetTableLabel = clearTargetTableId
    ? activeClearTarget?.tableLabel ?? tableLabelById.get(clearTargetTableId) ?? `Table ${clearTargetTableId}`
    : ''
  const clearTargetSubtotalCents = clearTargetOrders
    .filter(isBillableOrder)
    .reduce((sum, order) => sum + order.total_cents, 0)
  const clearTargetDiscountPercentage =
    discountMode === 'percentage' && discountPercentage.trim() !== ''
      ? Number.parseFloat(discountPercentage)
      : null
  const clearTargetDiscountAmountCents =
    discountMode === 'amount' && discountPercentage.trim() !== ''
      ? parsePriceToCents(discountPercentage)
      : null
  const activeSettlementTarget: SettlementTarget | null = activeClearTarget
    ? {
      kind: 'table',
      id: activeClearTarget.tableId,
      label: clearTargetTableLabel,
      guestName: activeClearTarget.guestName,
      guestPhone: activeClearTarget.guestPhone,
      orders: clearTargetOrders
    }
    : closeTargetOutCheck
      ? {
        kind: 'outCheck',
        id: closeTargetOutCheck.id,
        label: `Check ${closeTargetOutCheck.id.slice(0, 8)}`,
        guestName: closeTargetOutCheck.customer_name,
        guestPhone: closeTargetOutCheck.customer_phone,
        orders: closeTargetOutCheck.orders
      }
      : null
  const billableSettlementOrders = activeSettlementTarget?.orders.filter(isBillableOrder) ?? []
  const settlementSubtotalCents = billableSettlementOrders.reduce(
    (sum, order) => sum + order.total_cents,
    0
  )
  const settlementReceiptPayload =
    activeSettlementTarget && billableSettlementOrders.length > 0
      ? buildReceiptPayloadForOrders({
        guestName: activeSettlementTarget.guestName,
        orders: billableSettlementOrders,
        discountPercentage: clearTargetDiscountPercentage,
        discountAmountCents: clearTargetDiscountAmountCents
      })
      : null
  const normalizedTabSearchQuery = tabSearchQuery.trim().toLowerCase()
  const normalizedClearTargetPhone = normalizePhone(activeSettlementTarget?.guestPhone ?? '')
  const tabTransferAmountCents = settlementSubtotalCents
  const sortedTabs = useMemo(() => {
    const tabs = tabsData?.tabs ?? []

    return [...tabs].sort((left, right) => {
      const leftMatchesPhone = normalizedClearTargetPhone && left.phone === normalizedClearTargetPhone
      const rightMatchesPhone = normalizedClearTargetPhone && right.phone === normalizedClearTargetPhone

      if (leftMatchesPhone !== rightMatchesPhone) {
        return leftMatchesPhone ? -1 : 1
      }

      if (right.due_cents !== left.due_cents) {
        return right.due_cents - left.due_cents
      }

      return left.name.localeCompare(right.name)
    })
  }, [normalizedClearTargetPhone, tabsData])
  const filteredTabs = useMemo(() => {
    if (!normalizedTabSearchQuery) {
      return sortedTabs
    }

    return sortedTabs.filter((tab) =>
      `${tab.name} ${tab.phone}`.toLowerCase().includes(normalizedTabSearchQuery)
    )
  }, [normalizedTabSearchQuery, sortedTabs])
  const selectedTabAccount = (tabsData?.tabs ?? []).find((tab) => tab.id === selectedTabAccountId) ?? null
  useEffect(() => {
    if ((!clearTargetTableId && !closeTargetOutCheckId) || sortedTabs.length === 0) {
      return
    }

    setSelectedTabAccountId((current) =>
      sortedTabs.some((tab) => tab.id === current) ? current : sortedTabs[0]?.id ?? ''
    )
  }, [clearTargetTableId, closeTargetOutCheckId, sortedTabs])
  const kotTargetSession =
    data.sessions.find((session) => session.table_id === kotDialogTableId) ?? null
  const kotTargetOrders = kotDialogTableId ? ordersByTable.get(kotDialogTableId) ?? [] : []
  const kotTargetTableLabel = kotDialogTableId
    ? tableLabelById.get(kotDialogTableId) ?? `Table ${kotDialogTableId}`
    : ''
  const searchSummary = normalizedSearchQuery
    ? `${filteredMenuItems.length} matching item${filteredMenuItems.length === 1 ? '' : 's'}`
    : `${menuItems.length} item${menuItems.length === 1 ? '' : 's'} available`
  const isRemovingOrderItem = removeOrderItemTarget
    ? pendingOrderItemIds.includes(removeOrderItemTarget.itemId)
    : false

  useEffect(() => {
    if (!menuCategorySections.length) {
      setActiveMenuCategoryId('')
      return
    }

    setActiveMenuCategoryId((current) =>
      menuCategorySections.some((category) => category.id === current)
        ? current
        : menuCategorySections[0].id
    )
  }, [menuCategorySections])

  useEffect(() => {
    if (!isAddOrderDialogOpen) {
      lastNavigatorScrollIdRef.current = null
      return
    }

    const container = adminMenuResultsRef.current
    if (!container || menuCategorySections.length < 2) {
      return
    }

    let rafId: number | null = null

    const updateActiveCategory = () => {
      rafId = null

      const containerTop = container.getBoundingClientRect().top
      let bestId: string | null = null
      let bestTop = Number.NEGATIVE_INFINITY
      let closestPositiveId: string | null = null
      let closestPositiveTop = Number.POSITIVE_INFINITY

      for (const category of menuCategorySections) {
        const element = document.getElementById(category.anchorId)
        if (!(element instanceof HTMLElement)) {
          continue
        }

        const top = element.getBoundingClientRect().top - containerTop

        if (top <= 16 && top > bestTop) {
          bestTop = top
          bestId = category.id
        } else if (top > 16 && top < closestPositiveTop) {
          closestPositiveTop = top
          closestPositiveId = category.id
        }
      }

      const nextId = bestId ?? closestPositiveId ?? menuCategorySections[0]?.id ?? ''
      if (nextId && nextId !== activeMenuCategoryId) {
        setActiveMenuCategoryId(nextId)
      }
    }

    const handleScroll = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(updateActiveCategory)
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()

    return () => {
      container.removeEventListener('scroll', handleScroll)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [activeMenuCategoryId, isAddOrderDialogOpen, menuCategorySections])

  useEffect(() => {
    if (!isAddOrderDialogOpen) return
    if (menuCategorySections.length < 2) return
    if (!activeMenuCategoryId) return

    const container = adminNavigatorInnerRef.current
    if (!container) return

    if (lastNavigatorScrollIdRef.current === activeMenuCategoryId) return

    const pill = container.querySelector(
      `[data-category-id="${activeMenuCategoryId}"]`
    ) as HTMLElement | null
    if (!pill) return

    lastNavigatorScrollIdRef.current = activeMenuCategoryId
    pill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [activeMenuCategoryId, isAddOrderDialogOpen, menuCategorySections.length])

  function adjustQuantity(itemId: string, delta: number, portion?: Portion | null) {
    setQuantities((current) => {
      const key = buildQuantityKey(itemId, portion ?? null)
      const nextQuantity = Math.max(0, (current[key] ?? 0) + delta)

      if (nextQuantity === 0) {
        const { [key]: _removed, ...rest } = current
        return rest
      }

      return {
        ...current,
        [key]: nextQuantity
      }
    })
  }

  function resetOrderComposer() {
    setOrderType(tables.length > 0 ? 'table' : 'out')
    setSearchQuery('')
    setNote('')
    setCustomerName('Guest')
    setCustomerPhone('')
    setSelectedOutCheckId(null)
    setQuantities({})
    setCustomItems([])
    setCustomItemName('')
    setCustomItemPrice('')
    setSelectedTableId((current) =>
      tables.some((table) => table.id === current)
        ? current
        : tables[0]?.id ?? ''
    )
  }

  function handleAddCustomItem() {
    const name = customItemName.trim()
    const unitPriceCents = parsePriceToCents(customItemPrice)

    if (!name) {
      setFlash({ tone: 'error', message: 'Enter a custom item name.' })
      return
    }

    if (unitPriceCents === null || unitPriceCents <= 0) {
      setFlash({ tone: 'error', message: 'Enter a valid custom item price.' })
      return
    }

    setCustomItems((current) => [
      ...current,
      {
        id: createLocalId(),
        name,
        unitPriceCents,
        quantity: 1
      }
    ])
    setCustomItemName('')
    setCustomItemPrice('')
  }

  function adjustCustomItemQuantity(customItemId: string, delta: number) {
    setCustomItems((current) => {
      const next = current
        .map((item) =>
          item.id === customItemId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)

      return next
    })
  }

  async function refreshAdminOverviewState() {
    await refreshOverview()
  }

  function refreshAdminOverviewStateInBackground() {
    void refreshAdminOverviewState()
  }

  function setOrderItemPending(itemId: string, isPending: boolean) {
    setPendingOrderItemIds((current) => {
      if (isPending) {
        return current.includes(itemId) ? current : [...current, itemId]
      }

      return current.filter((currentItemId) => currentItemId !== itemId)
    })
  }

  async function handleCreateAdminOrder() {
    if (orderType === 'table' && !selectedTableId) {
      setFlash({
        tone: 'error',
        message: 'Choose a table before creating the order.'
      })
      return
    }

    if (orderType === 'out' && !customerName.trim()) {
      setFlash({
        tone: 'error',
        message: 'Enter a customer name for the out check.'
      })
      return
    }

    if (!hasAnyOrderItems) {
      setFlash({
        tone: 'error',
        message: 'Add at least one item to the order.'
      })
      return
    }

    setFlash(null)
    setIsSubmittingOrder(true)

    const result = await apiFetch<{ message?: string; receiptUrl?: string }>(
      '/api/admin/orders',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          orderType,
          tableId: orderType === 'table' ? selectedTableId : undefined,
          outCheckId: orderType === 'out' ? selectedOutCheckId ?? undefined : undefined,
          customerName: orderType === 'out' ? customerName : undefined,
          customerPhone: orderType === 'out' ? customerPhone : undefined,
          note,
          items: selectedItems.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
            portion: item.portion ?? undefined
          })),
          customItems: normalizedCustomItems.map((item) => ({
            name: item.name,
            unitPriceCents: item.unitPriceCents,
            quantity: item.quantity
          }))
        })
      },
      'Could not create the admin order.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        setIsClearingTable(false)
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setIsSubmittingOrder(false)
      return
    }

    const payload = result.data

    resetOrderComposer()
    setIsAddOrderDialogOpen(false)
    setFlash({
      tone: 'success',
      message: payload?.message ?? 'Admin order created.'
    })
    setIsSubmittingOrder(false)
  }

  function selectOutCheck(outCheckId: string | null) {
    setSelectedOutCheckId(outCheckId)

    if (!outCheckId) {
      setCustomerName('Guest')
      setCustomerPhone('')
      return
    }

    const outCheck = data.outChecks.find((entry) => entry.id === outCheckId)
    if (!outCheck) {
      return
    }

    setCustomerName(outCheck.customer_name)
    setCustomerPhone(outCheck.customer_phone ?? '')
  }

  function handleAddOutCheckOrder(outCheck: AdminOutCheck) {
    resetOrderComposer()
    setOrderType('out')
    selectOutCheck(outCheck.id)
    setFlash(null)
    setIsAddOrderDialogOpen(true)
  }

  async function handleOpenOutCheckReceipt(outCheckId: string) {
    setPendingReceiptOutCheckId(outCheckId)

    const result = await apiFetch<{ message?: string; receiptUrl?: string }>(
      `/api/admin/out-checks/${outCheckId}/receipt-token`,
      {
        method: 'POST'
      },
      'Could not open the receipt right now.'
    )

    if (!result.ok || !result.data?.receiptUrl) {
      if (!result.ok && result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the receipt right now.' : result.message
      })
      setPendingReceiptOutCheckId(null)
      return
    }

    setPendingReceiptOutCheckId(null)
    const receiptWindow = window.open(result.data.receiptUrl, '_blank')

    if (!receiptWindow) {
      setFlash({
        tone: 'error',
        message: 'Receipt page was blocked. Allow pop-ups and try again.'
      })
    }
  }

  async function handleCloseOutCheck() {
    if (!closeTargetOutCheckId) {
      return
    }

    setFlash(null)
    setIsClosingOutCheck(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/out-checks/${closeTargetOutCheckId}/close-out`,
      {
        method: 'POST'
      },
      'Could not close the out check.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setIsClosingOutCheck(false)
      return
    }

    const closedOutCheckId = closeTargetOutCheckId
    setData((current) => ({
      ...current,
      outChecks: current.outChecks.filter((outCheck) => outCheck.id !== closedOutCheckId),
      orders: current.orders.filter((order) => order.out_check_id !== closedOutCheckId)
    }))
    setCloseTargetOutCheckId(null)
    setDiscountPercentage('')
    setDiscountMode('percentage')
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
    setInlineTabName('')
    setInlineTabPhone('')
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Out check closed.'
    })
    setIsClosingOutCheck(false)
  }

  async function handleTransferOutCheckToTab(tabAccountId = selectedTabAccountId) {
    if (!closeTargetOutCheckId || !tabAccountId) {
      setFlash({ tone: 'error', message: 'Choose a tab account first.' })
      return
    }

    setFlash(null)
    setIsTransferringToTab(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/out-checks/${closeTargetOutCheckId}/transfer-to-tab`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tabAccountId
        })
      },
      'Could not transfer the out check to tab.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setIsTransferringToTab(false)
      return
    }

    const transferredOutCheckId = closeTargetOutCheckId
    setData((current) => ({
      ...current,
      outChecks: current.outChecks.filter((outCheck) => outCheck.id !== transferredOutCheckId),
      orders: current.orders.filter((order) => order.out_check_id !== transferredOutCheckId)
    }))
    setTabsData(null)
    setCloseTargetOutCheckId(null)
    setDiscountPercentage('')
    setDiscountMode('percentage')
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
    setInlineTabName('')
    setInlineTabPhone('')
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Out check transferred to tab.'
    })
    setIsTransferringToTab(false)
    refreshAdminOverviewStateInBackground()
  }

  async function handleOrderStatusChange(
    tableId: string,
    orderId: string,
    nextStatus: OrderStatus
  ) {
    setFlash(null)
    setPendingStatusKey(`${orderId}:${nextStatus}`)

    const result = await apiFetch<{ message?: string; status?: OrderStatus }>(
      `/api/admin/tables/${tableId}/orders/${orderId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: nextStatus
        })
      },
      'Could not update the order status.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setPendingStatusKey(null)
      return
    }

    setData((current) => ({
      ...current,
      orders: current.orders.map((order) =>
        order.id === orderId
          ? {
            ...order,
            status: result.data?.status ?? nextStatus
          }
          : order
      )
    }))
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Order status updated.'
    })
    setPendingStatusKey(null)
  }

  async function mutateOrderItem(
    orderId: string,
    itemId: string,
    action: OrderItemMutationAction
  ) {
    setFlash(null)
    setOrderItemPending(itemId, true)

    const fallbackMessage =
      action === 'decrement'
        ? 'Could not update the order item.'
        : 'Could not remove the order item.'

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/orders/${orderId}/items/${itemId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action })
      },
      fallbackMessage
    )

    if (!result.ok) {
      if (result.status === 401) {
        setOrderItemPending(itemId, false)
        router.replace('/admin/login?error=unauthorized')
        return false
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setOrderItemPending(itemId, false)
      return false
    }

    await refreshAdminOverviewState()
    setFlash({
      tone: 'success',
      message:
        result.data?.message ??
        (action === 'decrement' ? 'Order item quantity updated.' : 'Order item removed.')
    })
    setOrderItemPending(itemId, false)
    return true
  }

  async function handleDecrementOrderItem(orderId: string, itemId: string) {
    await mutateOrderItem(orderId, itemId, 'decrement')
  }

  async function handleConfirmRemoveOrderItem() {
    if (!removeOrderItemTarget) {
      return
    }

    const { orderId, itemId } = removeOrderItemTarget
    const didRemove = await mutateOrderItem(orderId, itemId, 'remove')

    if (didRemove) {
      setRemoveOrderItemTarget(null)
    }
  }

  function renderOrderItemActions(order: AdminOrder, item: AdminOrder['items'][number]) {
    const isPending = pendingOrderItemIds.includes(item.id)

    return (
      <>
        <LoadingButton
          variant="secondary"
          size="sm"
          type="button"
          loading={isPending}
          loadingLabel="-1"
          disabled={isPending}
          onClick={() => void handleDecrementOrderItem(order.id, item.id)}
        >
          -1
        </LoadingButton>
        <Button
          variant="secondary"
          size="sm"
          type="button"
          disabled={isPending}
          onClick={() =>
            setRemoveOrderItemTarget({
              orderId: order.id,
              itemId: item.id,
              itemName: item.item_name,
              cancelsOrder: order.items.length === 1
            })
          }
        >
          Remove
        </Button>
      </>
    )
  }

  async function handleClearTable() {
    if (!clearTargetTableId || !activeClearTarget) {
      return
    }

    setFlash(null)
    setIsClearingTable(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/tables/${clearTargetTableId}/session`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: activeClearTarget.sessionId
        })
      },
      'Could not clear the table session.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setIsClearingTable(false)
      return
    }

    setData((current) => ({
      ...current,
      sessions: current.sessions.filter((session) => session.id !== activeClearTarget.sessionId),
      orders: current.orders.filter((order) => order.session_id !== activeClearTarget.sessionId),
      serviceRequests: current.serviceRequests.filter(
        (request) => request.session_id !== activeClearTarget.sessionId
      )
    }))

    if (expandedTableId === clearTargetTableId) {
      setExpandedTableId(null)
    }

    setClearTargetTableId(null)
    setClearTargetSnapshot(null)
    setDiscountPercentage('')
    setDiscountMode('percentage')
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
    setInlineTabName('')
    setInlineTabPhone('')
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Table session cleared.'
    })
    setIsClearingTable(false)
  }

  async function handleTransferTableToTab(tabAccountId = selectedTabAccountId) {
    if (!clearTargetTableId || !activeClearTarget || !tabAccountId) {
      setFlash({ tone: 'error', message: 'Choose a tab account first.' })
      return
    }

    setFlash(null)
    setIsTransferringToTab(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/tables/${clearTargetTableId}/session/transfer-to-tab`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: activeClearTarget.sessionId,
          tabAccountId
        })
      },
      'Could not transfer the table session to tab.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        setIsTransferringToTab(false)
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.message
      })
      setIsTransferringToTab(false)
      return
    }

    const nextData = await refreshOverview()

    if (nextData) {
      setData(nextData)
    } else {
      setData((current) => ({
        ...current,
        sessions: current.sessions.filter((session) => session.id !== activeClearTarget.sessionId),
        orders: current.orders.filter((order) => order.session_id !== activeClearTarget.sessionId),
        serviceRequests: current.serviceRequests.filter(
          (request) => request.session_id !== activeClearTarget.sessionId
        )
      }))
    }

    if (expandedTableId === clearTargetTableId) {
      setExpandedTableId(null)
    }

    setTabsData(null)
    setClearTargetTableId(null)
    setClearTargetSnapshot(null)
    setDiscountPercentage('')
    setDiscountMode('percentage')
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
    setInlineTabName('')
    setInlineTabPhone('')
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Table session transferred to tab.'
    })
    setIsTransferringToTab(false)
  }

  async function createSettlementReceiptToken() {
    if (!settlementReceiptPayload || !activeSettlementTarget) {
      setFlash({ tone: 'error', message: 'No receipt is available for this service.' })
      return null
    }

    const result = await apiFetch<{ token?: string; receiptUrl?: string; message?: string }>(
      '/api/admin/print/receipt-token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payload: settlementReceiptPayload
        })
      },
      'Could not open the receipt right now.'
    )

    if (!result.ok || !result.data?.token || !result.data?.receiptUrl) {
      if (!result.ok && result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the receipt right now.' : result.message
      })
      return null
    }

    return result.data
  }

  async function loadReceiptBluetoothPrintJson(responseUrl: URL) {
    const result = await apiFetch<unknown>(
      responseUrl.toString(),
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load receipt print JSON before launch.'
    )

    if (!result.ok) {
      setReceiptLaunchMessage(result.message)
      return false
    }

    console.log('Receipt Bluetooth print JSON', result.data)
    return true
  }

  async function handleLaunchTableReceiptPrint(platform: 'android' | 'ios') {
    setIsOpeningReceipt(true)
    setReceiptLaunchMessage(
      platform === 'android'
        ? 'If nothing opens, try this page in Android Chrome instead of the installed app.'
        : 'If nothing opens, enable Browser Print in the iOS Bluetooth Print app settings first.'
    )

    const result = await createSettlementReceiptToken()

    if (!result?.token) {
      setIsOpeningReceipt(false)
      return
    }

    const responseUrl = new URL(
      `/api/print/receipt?token=${encodeURIComponent(result.token)}`,
      window.location.origin
    )
    await loadReceiptBluetoothPrintJson(responseUrl)
    window.location.href =
      platform === 'android'
        ? `my.bluetoothprint.scheme://${responseUrl.toString()}`
        : `bprint://${responseUrl.toString()}`
    setIsOpeningReceipt(false)
  }

  async function handlePrintTableReceiptOnWindows() {
    setIsOpeningReceipt(true)
    setReceiptLaunchMessage('Opening Windows print dialog...')

    const result = await createSettlementReceiptToken()

    if (!result?.receiptUrl) {
      setIsOpeningReceipt(false)
      return
    }

    setReceiptPrintFrameUrl(result.receiptUrl)
    setIsOpeningReceipt(false)
  }

  function handleReceiptPrintFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    const frameWindow = event.currentTarget.contentWindow

    if (!frameWindow) {
      setReceiptLaunchMessage('Could not open the Windows print dialog.')
      return
    }

    frameWindow.focus()
    frameWindow.print()
    setReceiptLaunchMessage('Windows print dialog opened.')
  }

  async function handleCreateInlineTabAndTransfer() {
    const name = inlineTabName.trim()
    const phone = normalizePhone(inlineTabPhone)

    if (!name) {
      setFlash({ tone: 'error', message: 'Enter a tab account name.' })
      return
    }

    if (!/^\d{10}$/.test(phone)) {
      setFlash({ tone: 'error', message: 'Enter a valid 10-digit phone number.' })
      return
    }

    setFlash(null)
    setIsCreatingInlineTab(true)

    const result = await apiFetch<{ tab?: { id: string }; message?: string }>(
      '/api/admin/tabs',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone })
      },
      'Could not create tab account.'
    )

    if (!result.ok || !result.data?.tab?.id) {
      if (!result.ok && result.status === 401) {
        setIsCreatingInlineTab(false)
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not create tab account.' : result.message
      })
      setIsCreatingInlineTab(false)
      return
    }

    setSelectedTabAccountId(result.data.tab.id)
    setIsCreatingInlineTab(false)

    if (activeSettlementTarget?.kind === 'outCheck') {
      await handleTransferOutCheckToTab(result.data.tab.id)
      return
    }

    await handleTransferTableToTab(result.data.tab.id)
  }

  function handleOpenKotDialog(tableId: string) {
    const session = data.sessions.find((entry) => entry.table_id === tableId)
    const orders = ordersByTable.get(tableId) ?? []

    if (!session || orders.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No orders found for this table.'
      })
      return
    }

    setFlash(null)
    setOpenTableMenuId(null)
    setKotLaunchMessage(null)
    setKotDialogTableId(tableId)
  }

  async function createKotPrintToken() {
    if (!kotDialogTableId || !kotTargetSession || kotTargetOrders.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No orders found for this table.'
      })
      return null
    }

    const payload = buildKotPayloadForOrders({
      tableLabel: kotTargetTableLabel,
      guestName: kotTargetSession.guest_name,
      orders: kotTargetOrders
    })

    const result = await apiFetch<{ token?: string; kotUrl?: string; message?: string }>(
      '/api/admin/print/kot-token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          payload
        })
      },
      'Could not open the KOT right now.'
    )

    if (!result.ok || !result.data?.token || !result.data?.kotUrl) {
      if (!result.ok && result.status === 401) {
        router.replace('/admin/login?error=unauthorized')
        return
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the KOT right now.' : result.message
      })
      return null
    }

    return result.data
  }

  async function loadKotBluetoothPrintJson(responseUrl: URL) {
    const result = await apiFetch<unknown>(
      responseUrl.toString(),
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load KOT print JSON before launch.'
    )

    if (!result.ok) {
      setKotLaunchMessage(result.message)
      return false
    }

    console.log('KOT Bluetooth print JSON', result.data)
    return true
  }

  async function handleLaunchKotPrint(platform: 'android' | 'ios') {
    if (!kotDialogTableId) {
      return
    }

    setPendingKotTableId(kotDialogTableId)
    setKotLaunchMessage(
      platform === 'android'
        ? 'If nothing opens, try this page in Android Chrome instead of the installed app.'
        : 'If nothing opens, enable Browser Print in the iOS Bluetooth Print app settings first.'
    )

    const result = await createKotPrintToken()

    if (!result?.token) {
      setPendingKotTableId(null)
      return
    }

    const responseUrl = new URL(
      `/api/print/kot?token=${encodeURIComponent(result.token)}`,
      window.location.origin
    )
    await loadKotBluetoothPrintJson(responseUrl)
    window.location.href =
      platform === 'android'
        ? `my.bluetoothprint.scheme://${responseUrl.toString()}`
        : `bprint://${responseUrl.toString()}`
    setPendingKotTableId(null)
  }

  async function handlePrintKotOnWindows() {
    if (!kotDialogTableId) {
      return
    }

    setPendingKotTableId(kotDialogTableId)
    setKotLaunchMessage('Opening Windows print dialog...')

    const result = await createKotPrintToken()

    if (!result?.kotUrl) {
      setPendingKotTableId(null)
      return
    }

    setKotPrintFrameUrl(result.kotUrl)
    setPendingKotTableId(null)
  }

  function handleKotPrintFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    const frameWindow = event.currentTarget.contentWindow

    if (!frameWindow) {
      setKotLaunchMessage('Could not open the Windows print dialog.')
      return
    }

    frameWindow.focus()
    frameWindow.print()
    setKotLaunchMessage('Windows print dialog opened.')
  }

  function renderStatusButton(order: AdminOrder, status: OrderStatus) {
    const isCurrentStatus = order.status === status
    const isPending = pendingStatusKey === `${order.id}:${status}`

    return (
      <LoadingButton
        variant={isCurrentStatus ? 'default' : 'secondary'}
        size="form"
        className="md:w-auto"
        type="button"
        loading={isPending}
        loadingLabel={`Updating to ${status}...`}
        disabled={isCurrentStatus || Boolean(pendingStatusKey) || !order.table_id}
        onClick={() => {
          if (order.table_id) {
            void handleOrderStatusChange(order.table_id, order.id, status)
          }
        }}
      >
        {status}
      </LoadingButton>
    )
  }

  function jumpToAdminMenuCategory(categoryId: string, anchorId: string) {
    const container = adminMenuResultsRef.current
    const element = document.getElementById(anchorId)

    if (!(container instanceof HTMLElement) || !(element instanceof HTMLElement)) {
      return
    }

    const containerRect = container.getBoundingClientRect()
    const elementRect = element.getBoundingClientRect()
    const nextTop = container.scrollTop + (elementRect.top - containerRect.top) - 12

    container.scrollTo({
      top: Math.max(0, nextTop),
      behavior: 'smooth'
    })
    setActiveMenuCategoryId(categoryId)
  }

  function scrollActiveOrders(direction: 'previous' | 'next') {
    const carousel = activeOrdersCarouselRef.current
    if (!carousel) return

    const firstItem = carousel.querySelector('.activeOrdersCarouselItem')
    const itemWidth =
      firstItem instanceof HTMLElement
        ? firstItem.getBoundingClientRect().width
        : 360

    carousel.scrollBy({
      left: direction === 'next' ? itemWidth + 14 : -(itemWidth + 14),
      behavior: 'smooth'
    })
  }

  function openAddOrderDialog() {
    resetOrderComposer()
    setFlash(null)
    setIsCreateMenuOpen(false)
    setIsAddOrderDialogOpen(true)
  }

  return (
    <div className="sectionStack">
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
            onClick={() => setIsCreateMenuOpen((current) => !current)}
          >
            +
          </Button>
          {isCreateMenuOpen ? (
            <div className="adminCreateMenuPanel" id={createMenuId} role="menu" aria-label="Create actions">
              <button
                className="adminCreateMenuItem"
                type="button"
                role="menuitem"
                onClick={openAddOrderDialog}
              >
                Add order
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {flash ? <FlashMessage tone={flash.tone}>{flash.message}</FlashMessage> : null}

      <SectionCard>
        <div className="activeOrdersHeader">
          <div>
            <h2>Active orders</h2>
          </div>
          {activeOrders.length > 0 ? (
            <div className="activeOrdersNav" aria-label="Active order navigation">
              <Button
                variant="secondary"
                size="icon"
                type="button"
                aria-label="Previous active orders"
                onClick={() => scrollActiveOrders('previous')}
              >
                ‹
              </Button>
              <Button
                variant="secondary"
                size="icon"
                type="button"
                aria-label="Next active orders"
                onClick={() => scrollActiveOrders('next')}
              >
                ›
              </Button>
            </div>
          ) : null}
        </div>

        {activeOrders.length === 0 ? (
          <p className="finePrint">
            <em>No active orders.</em>
          </p>
        ) : (
          <div className="activeOrdersCarousel" aria-label="Active orders" ref={activeOrdersCarouselRef}>
            <div className="activeOrdersCarouselTrack">
              {activeOrders.map((order) => (
                <div className="activeOrdersCarouselItem" key={order.id}>
                  <OrderCard
                    title={order.table_id ? `Table ${order.table_id}` : 'Out check'}
                    timestamp={formatTimestamp(order.created_at)}
                    summary={
                      <p>
                        {formatOrderIdentity(order.ordered_by_name, order.ordered_by_phone)} ·{' '}
                        <StatusBadge>{order.status}</StatusBadge>
                      </p>
                    }
                    items={order.items.map((item, index) => ({
                      id: item.id ?? `${order.id}-${index}`,
                      name: item.item_name,
                      quantity: item.quantity,
                      total: toPrice(item.line_total_cents),
                      actions: renderOrderItemActions(order, item)
                    }))}
                    note={order.note}
                    total={toPrice(order.total_cents)}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </SectionCard>

      <div className="responsiveSplit">
        <SectionCard tone="support" style={{ flexGrow: 1 }}>
          <h2>Active service</h2>
          {data.sessions.length === 0 && data.outChecks.length === 0 ? (
            <p className="finePrint">
              <em>No active services.</em>
            </p>
          ) : (
            <div className="serviceCardGrid">
              {data.sessions.map((session) => {
                const orderCount = ordersByTable.get(session.table_id)?.length ?? 0
                const tableOrders = ordersByTable.get(session.table_id) ?? []
                const tableServiceRequests = serviceRequestsByTable.get(session.table_id) ?? []
                const isExpanded = expandedTableId === session.table_id
                const tableLabel = tableLabelById.get(session.table_id) ?? `Table ${session.table_id}`

                return (
                  <SectionCard
                    key={session.id}
                    tone="support"
                    style={{ display: "flex", gap: "16px", flexDirection: "column" }}
                    className="serviceCardSurface serviceCardSurfaceTable bg-[radial-gradient(circle_at_top_right,rgb(var(--accent-rgb)/0.08),transparent_32%),var(--card-bg-strong)]"
                  >
                    <div className="serviceCardMenu" ref={openTableMenuId === session.table_id ? tableMenuRef : null}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="serviceCardMenuTrigger"
                        aria-label={`Open actions for ${tableLabel}`}
                        aria-haspopup="menu"
                        aria-expanded={openTableMenuId === session.table_id}
                        onClick={() =>
                          setOpenTableMenuId((current) =>
                            current === session.table_id ? null : session.table_id
                          )
                        }
                      >
                        <span aria-hidden="true">...</span>
                      </Button>
                      {openTableMenuId === session.table_id ? (
                        <div className="serviceCardMenuPanel" role="menu">
                          <button
                            type="button"
                            className="serviceCardMenuItem"
                            role="menuitem"
                            disabled={isClearingTable}
                            onClick={() => {
                              setOpenTableMenuId(null)
                              setDiscountPercentage('')
                              setDiscountMode('percentage')
                              setClearTargetSnapshot({
                                tableId: session.table_id,
                                tableLabel,
                                sessionId: session.id,
                                guestName: session.guest_name,
                                guestPhone: session.guest_phone,
                                orders: tableOrders
                              })
                              setClearTargetTableId(session.table_id)
                            }}
                          >
                            Clear table
                          </button>
                          <button
                            type="button"
                            className="serviceCardMenuItem"
                            role="menuitem"
                            disabled={pendingKotTableId === session.table_id}
                            onClick={() => handleOpenKotDialog(session.table_id)}
                          >
                            Print KOT
                          </button>
                        </div>
                      ) : null}
                    </div>
                    <span className="serviceCardBookmark">
                      <svg
                        aria-hidden="true"
                        className="serviceCardBookmarkIcon"
                        viewBox="0 0 24 24"
                      >
                        <path d="M4 9h16v3H4V9Zm2 4h3v6H7v-4H6v4H4v-6h2Zm9 0h3v6h-2v-4h-1v4h-2v-6h2Z" />
                      </svg>
                      {tableLabel}
                    </span>
                    <SummaryRow>
                      <b>{session.guest_name}</b>
                      <span>{orderCount} order{orderCount === 1 ? '' : 's'}</span>
                    </SummaryRow>
                    {session.guest_phone ? <p>{session.guest_phone}</p> : null}
                    <div className="metaPillRow">
                      <span className="metaPill">
                        <span>Session PIN</span>
                        <strong>{session.session_pin}</strong>
                      </span>
                      <span className="metaPill">Last active {formatTimestamp(session.last_active_at)}</span>
                    </div>
                    <button
                      type="button"
                      className="serviceCardAccordionTrigger"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedTableId((current) =>
                          current === session.table_id ? null : session.table_id
                        )
                      }
                    >
                      <span>Details</span>
                      <span aria-hidden="true">{isExpanded ? '-' : '+'}</span>
                    </button>

                    {isExpanded ? (
                      <div className="stack pt-2">
                        <div className="stack">
                          <SummaryRow>
                            <strong>Open service requests</strong>
                            <span>{tableServiceRequests.length}</span>
                          </SummaryRow>
                          {tableServiceRequests.length === 0 ? (
                            <p className="finePrint">
                              No open payment or assistance requests for this table.
                            </p>
                          ) : (
                            tableServiceRequests.map((request) => (
                              <ServiceRequestCard
                                key={request.id}
                                title={
                                  request.request_type === 'payment'
                                    ? 'Payment requested'
                                    : 'Assistance requested'
                                }
                                timestamp={formatTimestamp(request.created_at)}
                                guestName={request.guest_name}
                                note={request.note}
                              />
                            ))
                          )}
                        </div>

                        <div className="stack">
                          <SummaryRow>
                            <strong>Current orders</strong>
                            <span>{tableOrders.length}</span>
                          </SummaryRow>
                          {tableOrders.length === 0 ? (
                            <p className="finePrint">
                              No orders for this table yet.
                            </p>
                          ) : (
                            tableOrders.map((order) => (
                              <OrderCard
                                key={order.id}
                                title={`Order ${order.id.slice(0, 8)}`}
                                timestamp={formatTimestamp(order.created_at)}
                                summary={
                                  <p>
                                    {formatOrderIdentity(order.ordered_by_name, order.ordered_by_phone)} ·{' '}
                                    <StatusBadge>{order.status}</StatusBadge>
                                  </p>
                                }
                                items={order.items.map((item, index) => ({
                                  id: item.id ?? `${order.id}-${index}`,
                                  name: item.item_name,
                                  quantity: item.quantity,
                                  total: toPrice(item.line_total_cents),
                                  actions: renderOrderItemActions(order, item)
                                }))}
                                note={order.note}
                                total={toPrice(order.total_cents)}
                                actions={
                                  <div className="adminStatusActions">
                                    {orderStatuses.map((status) => (
                                      <div key={`${order.id}-${status}`}>
                                        {renderStatusButton(order, status)}
                                      </div>
                                    ))}
                                  </div>
                                }
                              />
                            ))
                          )}
                        </div>

                        <ActionGroup layout="stack">
                          <p className="finePrint">
                            This closes the active guest session and archives its orders.
                          </p>
                        </ActionGroup>
                      </div>
                    ) : null}
                  </SectionCard>
                )
              })}
              {data.outChecks.map((outCheck) => {
                const outCheckTotal = outCheck.orders
                  .filter(isBillableOrder)
                  .reduce((sum, order) => sum + order.total_cents, 0)
                const isExpanded = expandedOutCheckId === outCheck.id

                return (
                  <SectionCard
                    key={outCheck.id}
                    tone="support"
                    style={{ display: "flex", gap: "16px", flexDirection: "column" }}
                    className="serviceCardSurface serviceCardSurfaceOutCheck bg-[radial-gradient(circle_at_top_right,rgb(var(--accent-rgb)/0.08),transparent_32%),var(--card-bg-strong)]"
                  >
                    <div className="serviceCardMenu" ref={openOutCheckMenuId === outCheck.id ? outCheckMenuRef : null}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="serviceCardMenuTrigger"
                        aria-label={`Open actions for check ${outCheck.id.slice(0, 8)}`}
                        aria-haspopup="menu"
                        aria-expanded={openOutCheckMenuId === outCheck.id}
                        onClick={() =>
                          setOpenOutCheckMenuId((current) =>
                            current === outCheck.id ? null : outCheck.id
                          )
                        }
                      >
                        <span aria-hidden="true">...</span>
                      </Button>
                      {openOutCheckMenuId === outCheck.id ? (
                        <div className="serviceCardMenuPanel" role="menu">
                          <button
                            type="button"
                            className="serviceCardMenuItem"
                            role="menuitem"
                            onClick={() => {
                              setOpenOutCheckMenuId(null)
                              handleAddOutCheckOrder(outCheck)
                            }}
                          >
                            Add order
                          </button>
                          <button
                            type="button"
                            className="serviceCardMenuItem"
                            role="menuitem"
                            disabled={pendingReceiptOutCheckId !== null || isClosingOutCheck}
                            onClick={() => {
                              setOpenOutCheckMenuId(null)
                              void handleOpenOutCheckReceipt(outCheck.id)
                            }}
                          >
                            Print receipt
                          </button>
                          <button
                            type="button"
                            className="serviceCardMenuItem"
                            role="menuitem"
                            disabled={isClosingOutCheck}
                            onClick={() => {
                              setOpenOutCheckMenuId(null)
                              setCloseTargetOutCheckId(outCheck.id)
                            }}
                          >
                            Close out check
                          </button>
                        </div>
                      ) : null}
                    </div>
                    <span className="serviceCardBookmark">
                      <svg
                        aria-hidden="true"
                        className="serviceCardBookmarkIcon"
                        viewBox="0 0 24 24"
                      >
                        <path d="M7 3h10v18l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2V3Zm3 5h6V6h-6v2Zm0 4h6v-2h-6v2Zm0 4h4v-2h-4v2Z" />
                      </svg>
                      Check {outCheck.id.slice(0, 8)}
                    </span>
                    <SummaryRow>
                      <b>{outCheck.customer_name}</b>
                      <span>{outCheck.orders.length} order{outCheck.orders.length === 1 ? '' : 's'}</span>
                    </SummaryRow>
                    <p>{outCheck.customer_phone || 'No phone number'}</p>
                    <div className="metaPillRow">
                      <span className="metaPill">Opened {formatTimestamp(outCheck.created_at)}</span>
                      <span className="metaPill">
                        <span>Check total</span>
                        <strong>{toPrice(outCheckTotal)}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="serviceCardAccordionTrigger"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedOutCheckId((current) =>
                          current === outCheck.id ? null : outCheck.id
                        )
                      }
                    >
                      <span>Details</span>
                      <span aria-hidden="true">{isExpanded ? '-' : '+'}</span>
                    </button>
                    {isExpanded ? (
                      <div className="stack pt-2">
                        {outCheck.orders.map((order) => (
                          <OrderCard
                            key={order.id}
                            title={`Order ${order.id.slice(0, 8)}`}
                            timestamp={formatTimestamp(order.created_at)}
                            summary={<StatusBadge>{order.status}</StatusBadge>}
                            items={order.items.map((item) => ({
                              id: item.id,
                              name: item.item_name,
                              quantity: item.quantity,
                              total: toPrice(item.line_total_cents),
                              actions: renderOrderItemActions(order, item)
                            }))}
                            note={order.note}
                            total={toPrice(order.total_cents)}
                          />
                        ))}
                      </div>
                    ) : null}
                  </SectionCard>
                )
              })}
            </div>
          )}
        </SectionCard>
      </div>

      <Dialog
        open={Boolean(removeOrderItemTarget)}
        onOpenChange={(open) => {
          if (!open && !isRemovingOrderItem) {
            setRemoveOrderItemTarget(null)
          }
        }}
      >
        <DialogContent
          aria-labelledby="admin-remove-order-item-title"
          onEscapeKeyDown={(event) => {
            if (isRemovingOrderItem) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isRemovingOrderItem) {
              event.preventDefault()
            }
          }}
        >
          {removeOrderItemTarget ? (
            <>
              <DialogHeader>
                <p className="eyebrow">Edit order</p>
                <DialogTitle id="admin-remove-order-item-title">Remove this item?</DialogTitle>
                <DialogDescription>
                  {removeOrderItemTarget.cancelsOrder
                    ? `Removing ${removeOrderItemTarget.itemName} will leave the order empty and mark it as cancelled.`
                    : `Remove ${removeOrderItemTarget.itemName} from the order.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <LoadingButton
                size="form"
                type="button"
                  loading={isRemovingOrderItem}
                  loadingLabel="Removing item..."
                  disabled={isRemovingOrderItem}
                  onClick={() => void handleConfirmRemoveOrderItem()}
                >
                  {removeOrderItemTarget.cancelsOrder ? 'Remove item and cancel order' : 'Remove item'}
                </LoadingButton>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(kotTargetSession)}
        onOpenChange={(open) => {
          if (!open && !pendingKotTableId) {
            setKotDialogTableId(null)
            setKotLaunchMessage(null)
            setKotPrintFrameUrl(null)
          }
        }}
      >
        <DialogContent
          onEscapeKeyDown={(event) => {
            if (pendingKotTableId) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (pendingKotTableId) {
              event.preventDefault()
            }
          }}
        >
          {kotTargetSession ? (
            <>
              <DialogHeader>
                <p className="eyebrow">Kitchen order ticket</p>
                <DialogTitle>Print KOT for {kotTargetTableLabel}</DialogTitle>
                <DialogDescription>
                  This ticket includes item names, portions, quantities, and order notes only.
                </DialogDescription>
              </DialogHeader>

              <div className="dialogSummary">
                <SummaryRow>
                  <span>Guest</span>
                  <strong>{kotTargetSession.guest_name}</strong>
                </SummaryRow>
                <SummaryRow>
                  <span>Orders</span>
                  <strong>{kotTargetOrders.length}</strong>
                </SummaryRow>
              </div>

              <div className="kotDialogPreview">
                {kotTargetOrders.map((order) => (
                  <section className="kotDialogOrder" key={order.id}>
                    <SummaryRow>
                      <strong>Order {order.id.slice(0, 8)}</strong>
                      <span>{formatTimestamp(order.created_at)}</span>
                    </SummaryRow>
                    <p className="finePrint">By {order.ordered_by_name}</p>
                    <table className="receiptItemsTable">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id}>
                            <td>{item.portion ? `${item.item_name} (${item.portion})` : item.item_name}</td>
                            <td>{item.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {order.note ? <p className="receiptNote">Note: {order.note}</p> : null}
                  </section>
                ))}
              </div>

              {kotLaunchMessage ? <p className="finePrint">{kotLaunchMessage}</p> : null}

              <div className="kotPrintChooser">
                <h3>Print</h3>
                <div className="kotPrintIconRow" role="group" aria-label="Print KOT options">
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingKotTableId !== null}
                    onClick={() => void handlePrintKotOnWindows()}
                    aria-label="Print KOT on Windows"
                  >
                    <span aria-hidden="true">WIN</span>
                    <strong>Windows</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingKotTableId !== null}
                    onClick={() => void handleLaunchKotPrint('android')}
                    aria-label="Print KOT on Android"
                  >
                    <span aria-hidden="true">A</span>
                    <strong>Android</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingKotTableId !== null}
                    onClick={() => void handleLaunchKotPrint('ios')}
                    aria-label="Print KOT on iOS"
                  >
                    <span aria-hidden="true">i</span>
                    <strong>iOS</strong>
                  </button>
                </div>
              </div>

            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {kotPrintFrameUrl ? (
        <iframe
          title="KOT print frame"
          src={kotPrintFrameUrl}
          className="hiddenPrintFrame"
          onLoad={handleKotPrintFrameLoad}
        />
      ) : null}

      <Dialog
        open={Boolean(activeSettlementTarget)}
        onOpenChange={(open) => {
          if (
            !open &&
            !isClearingTable &&
            !isClosingOutCheck &&
            !isOpeningReceipt &&
            !isTransferringToTab &&
            !isCreatingInlineTab
          ) {
            setClearTargetTableId(null)
            setClearTargetSnapshot(null)
            setCloseTargetOutCheckId(null)
            setDiscountPercentage('')
            setDiscountMode('percentage')
            setReceiptLaunchMessage(null)
            setReceiptPrintFrameUrl(null)
            setIsTableTransferDialogOpen(false)
            setTabSearchQuery('')
            setInlineTabName('')
            setInlineTabPhone('')
          }
        }}
      >
        <DialogContent
          className="settlementDialog"
          onEscapeKeyDown={(event) => {
            if (isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab || isCreatingInlineTab) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab || isCreatingInlineTab) {
              event.preventDefault()
            }
          }}
        >
          {activeSettlementTarget ? (
            <>
              <DialogHeader>
                <p className="eyebrow">
                  {activeSettlementTarget.kind === 'table' ? 'Settle table' : 'Settle out check'}
                </p>
                <DialogTitle id="clear-table-dialog-title">Settle {activeSettlementTarget.label}</DialogTitle>
                <DialogDescription>
                  Print the receipt, then record cash payment or move this service to a customer tab.
                </DialogDescription>
              </DialogHeader>

              <div className="settlementSummary">
                <div className="dialogSummary">
                  <SummaryRow>
                    <span>{activeSettlementTarget.kind === 'table' ? 'Table' : 'Check'}</span>
                    <strong>{activeSettlementTarget.label}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>{activeSettlementTarget.kind === 'table' ? 'Guest' : 'Customer'}</span>
                    <strong>{activeSettlementTarget.guestName}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>Orders</span>
                    <strong>{billableSettlementOrders.length}</strong>
                  </SummaryRow>
                  <SummaryRow variant="total">
                    <span>Order total</span>
                    <strong>{toPrice(settlementSubtotalCents)}</strong>
                  </SummaryRow>
                  {settlementReceiptPayload?.discountAmountCents ? (
                    <SummaryRow>
                      <span>Receipt discount</span>
                      <strong>-{toPrice(settlementReceiptPayload.discountAmountCents)}</strong>
                    </SummaryRow>
                  ) : null}
                  {settlementReceiptPayload ? (
                    <SummaryRow variant="total">
                      <span>Receipt total</span>
                      <strong>{toPrice(settlementReceiptPayload.grandTotalCents)}</strong>
                    </SummaryRow>
                  ) : null}
                </div>
                <div className="formField">
                  <label>Discount for receipt</label>
                  <div className="requestTypeRow" role="radiogroup" aria-label="Receipt discount type">
                    <label className="radioChoice">
                      <input
                        type="radio"
                        name="receipt-discount-mode"
                        value="percentage"
                        checked={discountMode === 'percentage'}
                        disabled={isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab}
                        onChange={() => setDiscountMode('percentage')}
                      />
                      <span>Percent</span>
                    </label>
                    <label className="radioChoice">
                      <input
                        type="radio"
                        name="receipt-discount-mode"
                        value="amount"
                        checked={discountMode === 'amount'}
                        disabled={isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab}
                        onChange={() => setDiscountMode('amount')}
                      />
                      <span>Amount</span>
                    </label>
                  </div>
                  <Input
                    id="receipt-discount"
                    name="receipt-discount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={discountMode === 'percentage' ? '100' : undefined}
                    step="0.01"
                    placeholder={discountMode === 'percentage' ? 'Optional %' : 'Optional amount'}
                    value={discountPercentage}
                    disabled={isClearingTable || isClosingOutCheck || isOpeningReceipt || isTransferringToTab}
                    onChange={(event) => setDiscountPercentage(event.target.value)}
                  />
                  <p className="finePrint">Discount affects printed receipt only. Tab transfer uses the order total.</p>
                </div>
              </div>

              <div className="settlementSection">
                <h3>Receipt</h3>
                <div className="kotPrintIconRow" role="group" aria-label="Print receipt options">
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={() => void handlePrintTableReceiptOnWindows()}
                    aria-label="Print receipt on Windows"
                  >
                    <span aria-hidden="true">WIN</span>
                    <strong>Windows</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={() => void handleLaunchTableReceiptPrint('android')}
                    aria-label="Print receipt on Android"
                  >
                    <span aria-hidden="true">A</span>
                    <strong>Android</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={isOpeningReceipt || isClearingTable || isClosingOutCheck || isTransferringToTab}
                    onClick={() => void handleLaunchTableReceiptPrint('ios')}
                    aria-label="Print receipt on iOS"
                  >
                    <span aria-hidden="true">i</span>
                    <strong>iOS</strong>
                  </button>
                </div>
                {receiptLaunchMessage ? <p className="finePrint">{receiptLaunchMessage}</p> : null}
              </div>

              <div className="settlementSection">
                <h3>Settle</h3>
                <div className="settlementChoiceGrid">
                  <LoadingButton
                    size="form"
                    type="button"
                    loading={isClearingTable || isClosingOutCheck}
                    loadingLabel="Recording cash..."
                    disabled={
                      isClearingTable ||
                      isClosingOutCheck ||
                      isOpeningReceipt ||
                      isTransferringToTab ||
                      isCreatingInlineTab
                    }
                    onClick={() => {
                      if (activeSettlementTarget.kind === 'outCheck') {
                        void handleCloseOutCheck()
                        return
                      }

                      void handleClearTable()
                    }}
                  >
                    Record cash payment
                  </LoadingButton>
                  <Button
                    variant="secondary"
                    size="form"
                    type="button"
                    disabled={
                      isClearingTable ||
                      isClosingOutCheck ||
                      isOpeningReceipt ||
                      isTransferringToTab ||
                      isCreatingInlineTab
                    }
                    onClick={() => setIsTableTransferDialogOpen(true)}
                  >
                    Transfer to tab
                  </Button>
                </div>
              </div>

            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={isTableTransferDialogOpen && Boolean(activeSettlementTarget)}
        onOpenChange={(open) => {
          if (!open && !isTransferringToTab && !isCreatingInlineTab) {
            setIsTableTransferDialogOpen(false)
          }
        }}
      >
        <DialogContent
          className="settlementDialog"
          onEscapeKeyDown={(event) => {
            if (isTransferringToTab || isCreatingInlineTab) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isTransferringToTab || isCreatingInlineTab) {
              event.preventDefault()
            }
          }}
        >
          {activeSettlementTarget ? (
            <>
              <DialogHeader>
                <p className="eyebrow">Transfer to tab</p>
                <DialogTitle>Move {activeSettlementTarget.label} to a tab</DialogTitle>
                <DialogDescription>
                  Choose an existing tab or create a new one, then confirm the transfer.
                </DialogDescription>
              </DialogHeader>

              <div className="settlementTransferPanel">
                <div className="settlementTransferHeader">
                  <div>
                    <strong>{activeSettlementTarget.guestName}</strong>
                    <p className="finePrint">
                      Move {toPrice(tabTransferAmountCents)} from {billableSettlementOrders.length} order
                      {billableSettlementOrders.length === 1 ? '' : 's'}.
                    </p>
                  </div>
                </div>
                <div className="formField">
                  <label htmlFor="table-transfer-tab-search">Find tab</label>
                  <Input
                    id="table-transfer-tab-search"
                    type="search"
                    placeholder="Search name or phone"
                    value={tabSearchQuery}
                    disabled={isLoadingTabs || isTransferringToTab || isCreatingInlineTab}
                    onChange={(event) => setTabSearchQuery(event.target.value)}
                  />
                </div>
                <div className="settlementTabList" role="radiogroup" aria-label="Tab accounts">
                  {isLoadingTabs ? (
                    <p className="finePrint">Loading tabs...</p>
                  ) : filteredTabs.length === 0 ? (
                    <p className="finePrint">No tab accounts match that search.</p>
                  ) : (
                    filteredTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className="settlementTabCard"
                        data-selected={selectedTabAccountId === tab.id}
                        role="radio"
                        aria-checked={selectedTabAccountId === tab.id}
                        disabled={isTransferringToTab || isCreatingInlineTab}
                        onClick={() => setSelectedTabAccountId(tab.id)}
                      >
                        <span>
                          <strong>{tab.name}</strong>
                          <span className="finePrint">{tab.phone}</span>
                        </span>
                        <span>
                          <span className="finePrint">Due</span>
                          <strong>{toPrice(tab.due_cents)}</strong>
                        </span>
                        <span>
                          <span className="finePrint">After</span>
                          <strong>{toPrice(tab.due_cents + tabTransferAmountCents)}</strong>
                        </span>
                      </button>
                    ))
                  )}
                </div>
                {selectedTabAccount ? (
                  <div className="dialogSummary">
                    <SummaryRow>
                      <span>Selected tab</span>
                      <strong>{selectedTabAccount.name}</strong>
                    </SummaryRow>
                    <SummaryRow>
                      <span>Amount moved</span>
                      <strong>{toPrice(tabTransferAmountCents)}</strong>
                    </SummaryRow>
                  </div>
                ) : null}
                <LoadingButton
                  variant="secondary"
                  size="form"
                  type="button"
                  loading={isTransferringToTab}
                  loadingLabel="Transferring..."
                  disabled={
                    isClearingTable ||
                    isClosingOutCheck ||
                    isOpeningReceipt ||
                    isTransferringToTab ||
                    isCreatingInlineTab ||
                    !selectedTabAccountId
                  }
                  onClick={() => {
                    if (activeSettlementTarget.kind === 'outCheck') {
                      void handleTransferOutCheckToTab()
                      return
                    }

                    void handleTransferTableToTab()
                  }}
                >
                  Transfer to tab
                </LoadingButton>
              </div>

            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {receiptPrintFrameUrl ? (
        <iframe
          title="Receipt print frame"
          src={receiptPrintFrameUrl}
          className="hiddenPrintFrame"
          onLoad={handleReceiptPrintFrameLoad}
        />
      ) : null}

      <Dialog
        open={isAddOrderDialogOpen}
        onOpenChange={(open) => {
          if (!isSubmittingOrder) {
            setIsAddOrderDialogOpen(open)
          }
        }}
      >
        <DialogContent
          className="adminOrderDialog"
          aria-labelledby="admin-add-order-title"
          onEscapeKeyDown={(event) => {
            if (isSubmittingOrder) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isSubmittingOrder) {
              event.preventDefault()
            }
          }}
        >
          <DialogHeader>
            <p className="eyebrow">Admin Order</p>
            <DialogTitle id="admin-add-order-title">Add order</DialogTitle>
            <DialogDescription>
              Choose whether this is a table order or an out-check order, then build the order.
            </DialogDescription>
          </DialogHeader>

          <div className="adminOrderDialogLayout">
            <div className="sectionStack">
              <div className="formField">
                <label>Order type</label>
                <div className="requestTypeRow">
                  <label className="radioChoice">
                    <input
                      type="radio"
                      name="admin-order-type"
                      value="table"
                      checked={orderType === 'table'}
                      disabled={tables.length === 0 || selectedOutCheckId !== null}
                      onChange={() => {
                        setSelectedOutCheckId(null)
                        setOrderType('table')
                      }}
                    />
                    <span>Table order</span>
                  </label>
                  <label className="radioChoice">
                    <input
                      type="radio"
                      name="admin-order-type"
                      value="out"
                      checked={orderType === 'out'}
                      disabled={selectedOutCheckId !== null}
                      onChange={() => setOrderType('out')}
                    />
                    <span>Out check</span>
                  </label>
                </div>
              </div>

              {orderType === 'table' ? (
                <div className="formField">
                  <label htmlFor="admin-order-table">Table</label>
                  <select
                    id="admin-order-table"
                    name="admin-order-table"
                    value={selectedTableId}
                    onChange={(event) => setSelectedTableId(event.target.value)}
                  >
                    {tables.map((table) => {
                      const session = data.sessions.find((entry) => entry.table_id === table.id)

                      return (
                        <option key={table.id} value={table.id}>
                          {session
                            ? `${table.label} · ${session.guest_name}`
                            : `${table.label} · No active session`}
                        </option>
                      )
                    })}
                  </select>
                </div>
              ) : (
                <>
                  <div className="formField">
                    <label htmlFor="admin-order-out-check">Out check</label>
                    <select
                      id="admin-order-out-check"
                      name="admin-order-out-check"
                      value={selectedOutCheckId ?? ''}
                      onChange={(event) => selectOutCheck(event.target.value || null)}
                    >
                      <option value="">New out check</option>
                      {data.outChecks.map((outCheck) => (
                        <option key={outCheck.id} value={outCheck.id}>
                          {outCheck.customer_name}
                          {outCheck.customer_phone ? ` - ${outCheck.customer_phone}` : ''}
                          {` - ${outCheck.orders.length} order${outCheck.orders.length === 1 ? '' : 's'}`}
                        </option>
                      ))}
                    </select>
                    <p className="finePrint">
                      {selectedOutCheck
                        ? 'This order will be added to the selected open out check.'
                        : 'A new out check will be created with this first order.'}
                    </p>
                  </div>
                  <div className="formField">
                    <label htmlFor="admin-order-customer-name">Name</label>
                    <Input
                      id="admin-order-customer-name"
                      name="admin-order-customer-name"
                      type="text"
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                      disabled={selectedOutCheckId !== null}
                      required
                    />
                  </div>
                  <div className="formField">
                    <label htmlFor="admin-order-customer-phone">Phone number</label>
                    <Input
                      id="admin-order-customer-phone"
                      name="admin-order-customer-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="Optional"
                      value={customerPhone}
                      onChange={(event) => setCustomerPhone(event.target.value)}
                      disabled={selectedOutCheckId !== null}
                    />
                  </div>
                </>
              )}

              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                label="Search items"
                placeholder="Search by item, description, or category"
                summary={searchSummary}
              >
                {menuCategorySections.length > 1 ? (
                  <nav className="menuFloatingNavigator" aria-label="Menu sections">
                    <div className="menuFloatingNavigatorInner" ref={adminNavigatorInnerRef}>
                      {menuCategorySections.map((category) => (
                        <Button
                          key={category.id}
                          className="menuFloatingNavigatorPill"
                          size="sm"
                          variant={activeMenuCategoryId === category.id ? 'default' : 'secondary'}
                          type="button"
                          data-category-id={category.id}
                          onClick={() => jumpToAdminMenuCategory(category.id, category.anchorId)}
                        >
                          {category.name}
                        </Button>
                      ))}
                    </div>
                  </nav>
                ) : null}
              </SearchBar>

              <div className="adminMenuSearchResults" ref={adminMenuResultsRef}>
                {filteredMenuItems.length === 0 ? (
                  <p className="finePrint">No menu items match that search.</p>
                ) : (
                  menuCategorySections.map((category) => (
                    <section
                      className="adminMenuCategorySection"
                      key={category.id}
                      id={category.anchorId}
                      data-category-id={category.id}
                    >
                      <div className="menuCategoryHeader">
                        <p className="eyebrow">{category.name}</p>
                        <h2>{category.name}</h2>
                      </div>
                      <div className="adminMenuCategoryRows">
                        {(filteredMenuItemsByCategory.get(category.id) ?? []).map((item) => (
                          (() => {
                            const portionEnabled = isPortionEnabled(item)

                            if (!portionEnabled) {
                              return (
                                <div className="adminMenuItemRow" key={item.id}>
                                  <div className="adminMenuItemInfo">
                                    <div className="adminMenuItemHeading">
                                      <strong>{item.name}</strong>
                                      <p className="finePrint">{toPrice(item.price_cents)}</p>
                                    </div>
                                  </div>
                                  <QuantityStepper
                                    className="adminMenuItemStepper"
                                    value={quantities[buildQuantityKey(item.id)] ?? 0}
                                    decrementLabel={`Remove one ${item.name}`}
                                    incrementLabel={`Add one ${item.name}`}
                                    onDecrement={() => adjustQuantity(item.id, -1)}
                                    onIncrement={() => adjustQuantity(item.id, 1)}
                                  />
                                </div>
                              )
                            }

                            return (
                              <Fragment key={item.id}>
                                <div className="adminMenuItemRow">
                                  <div className="adminMenuItemInfo">
                                    <div className="adminMenuItemHeading">
                                      <strong>{item.name} (Half)</strong>
                                      <p className="finePrint">{toPrice(item.half_price_cents ?? 0)}</p>
                                    </div>
                                  </div>
                                  <QuantityStepper
                                    className="adminMenuItemStepper"
                                    value={quantities[buildQuantityKey(item.id, 'half')] ?? 0}
                                    decrementLabel={`Remove half ${item.name}`}
                                    incrementLabel={`Add half ${item.name}`}
                                    onDecrement={() => adjustQuantity(item.id, -1, 'half')}
                                    onIncrement={() => adjustQuantity(item.id, 1, 'half')}
                                  />
                                </div>
                                <div className="adminMenuItemRow">
                                  <div className="adminMenuItemInfo">
                                    <div className="adminMenuItemHeading">
                                      <strong>{item.name} (Full)</strong>
                                      <p className="finePrint">{toPrice(item.full_price_cents ?? 0)}</p>
                                    </div>
                                  </div>
                                  <QuantityStepper
                                    className="adminMenuItemStepper"
                                    value={quantities[buildQuantityKey(item.id, 'full')] ?? 0}
                                    decrementLabel={`Remove full ${item.name}`}
                                    incrementLabel={`Add full ${item.name}`}
                                    onDecrement={() => adjustQuantity(item.id, -1, 'full')}
                                    onIncrement={() => adjustQuantity(item.id, 1, 'full')}
                                  />
                                </div>
                              </Fragment>
                            )
                          })()
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            </div>

            <div className="adminOrderSummaryCard">
              <div className="dialogSummary">
                <SummaryRow>
                  <span>Order type</span>
                  <strong>{orderType === 'table' ? 'Table order' : 'Out check'}</strong>
                </SummaryRow>
                {orderType === 'out' ? (
                  <SummaryRow>
                    <span>Target</span>
                    <strong>{selectedOutCheck ? 'Existing out check' : 'New out check'}</strong>
                  </SummaryRow>
                ) : null}
                <SummaryRow>
                  <span>{orderType === 'table' ? 'Table' : 'Customer'}</span>
                  <strong>
                    {orderType === 'table'
                      ? selectedTable?.label ?? 'Choose table'
                      : customerName.trim() || 'Enter name'}
                  </strong>
                </SummaryRow>
                <SummaryRow>
                  <span>{orderType === 'table' ? 'Session' : 'Phone'}</span>
                  <strong>
                    {orderType === 'table'
                      ? selectedSession?.guest_name ?? 'Guest session will be created'
                      : customerPhone.trim() || 'Not provided'}
                  </strong>
                </SummaryRow>
              </div>

              <div className="adminOrderSummaryList">
                {!hasAnyOrderItems ? (
                  <p className="finePrint">Select menu items or add a custom item to build the order.</p>
                ) : null}

                {selectedItems.map((item) => (
                  <div className="adminOrderSummaryItem" key={item.key}>
                    <div className="stack">
                      <SummaryRow>
                        <strong>{item.name}</strong>
                        <span>{toPrice(item.unitPriceCents * item.quantity)}</span>
                      </SummaryRow>
                      <p className="finePrint">{toPrice(item.unitPriceCents)} each</p>
                    </div>
                    <QuantityStepper
                      value={item.quantity}
                      decrementLabel={`Reduce ${item.name}`}
                      incrementLabel={`Increase ${item.name}`}
                      onDecrement={() => adjustQuantity(item.itemId, -1, item.portion)}
                      onIncrement={() => adjustQuantity(item.itemId, 1, item.portion)}
                    />
                  </div>
                ))}

                {normalizedCustomItems.length > 0
                  ? normalizedCustomItems.map((item) => (
                    <div className="adminOrderSummaryItem" key={item.id}>
                      <div className="stack">
                        <SummaryRow>
                          <strong>{item.name}</strong>
                          <span>{toPrice(item.unitPriceCents * item.quantity)}</span>
                        </SummaryRow>
                        <p className="finePrint">{toPrice(item.unitPriceCents)} each</p>
                      </div>
                      <QuantityStepper
                        value={item.quantity}
                        decrementLabel={`Reduce ${item.name}`}
                        incrementLabel={`Increase ${item.name}`}
                        onDecrement={() => adjustCustomItemQuantity(item.id, -1)}
                        onIncrement={() => adjustCustomItemQuantity(item.id, 1)}
                      />
                    </div>
                  ))
                  : null}
              </div>

              <div className="formField">
                <label htmlFor="admin-order-custom-item-name">Custom item</label>
                <div className="adminCustomItemRow">
                  <Input
                    id="admin-order-custom-item-name"
                    name="admin-order-custom-item-name"
                    type="text"
                    placeholder="Item name"
                    value={customItemName}
                    onChange={(event) => setCustomItemName(event.target.value)}
                  />
                  <Input
                    id="admin-order-custom-item-price"
                    name="admin-order-custom-item-price"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    value={customItemPrice}
                    onChange={(event) => setCustomItemPrice(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="adminCustomItemAdd"
                    disabled={isSubmittingOrder}
                    onClick={() => handleAddCustomItem()}
                  >
                    Add
                  </Button>
                </div>
                <p className="finePrint">Adds a one-off line item to this order (not saved to the menu).</p>
              </div>

              <div className="formField">
                <label htmlFor="admin-order-note">Note</label>
                <Textarea
                  id="admin-order-note"
                  name="admin-order-note"
                  rows={3}
                  placeholder="Optional order note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <SummaryRow variant="total">
                <span>Total</span>
                <strong>{toPrice(totalCents)}</strong>
              </SummaryRow>

              <DialogFooter>
                <LoadingButton
                  size="form"
                  type="button"
                  loading={isSubmittingOrder}
                  loadingLabel="Creating order..."
                  disabled={
                    isSubmittingOrder ||
                    !hasAnyOrderItems ||
                    (orderType === 'table' ? !selectedTableId : !customerName.trim())
                  }
                  onClick={() => void handleCreateAdminOrder()}
                >
                  {orderType === 'out' && selectedOutCheckId ? 'Add order to check' : 'Create order'}
                </LoadingButton>
              </DialogFooter>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
