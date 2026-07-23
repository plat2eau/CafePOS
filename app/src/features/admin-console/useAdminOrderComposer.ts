import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { searchMenuItems } from '@/lib/menu-search'
import type {
  AdminMenuCategory,
  AdminMenuItem,
  AdminOutCheck,
  AdminOverviewData,
  AdminTableOption
} from '@/lib/admin-data'
import {
  buildQuantityKey,
  createLocalId,
  isPortionEnabled,
  parsePriceToCents
} from './helpers'
import type {
  CustomOrderItemDraft,
  FlashState,
  OrderType,
  Portion
} from './types'

type UseAdminOrderComposerOptions = {
  menuCategories: AdminMenuCategory[]
  menuItems: AdminMenuItem[]
  tables: AdminTableOption[]
  sessions: AdminOverviewData['sessions']
  outChecks: AdminOutCheck[]
  isOpen: boolean
  setFlash: (flash: FlashState | null) => void
  onUnauthorized: () => void
  onCreated: () => void
}

export function useAdminOrderComposer({
  menuCategories,
  menuItems,
  tables,
  sessions,
  outChecks,
  isOpen,
  setFlash,
  onUnauthorized,
  onCreated
}: UseAdminOrderComposerOptions) {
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
  const [activeMenuCategoryId, setActiveMenuCategoryId] = useState('')
  const menuResultsRef = useRef<HTMLDivElement | null>(null)
  const navigatorInnerRef = useRef<HTMLDivElement | null>(null)
  const lastNavigatorScrollIdRef = useRef<string | null>(null)
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const normalizedSearchQuery = deferredSearchQuery.trim().toLowerCase()

  const categoryNameById = useMemo(
    () => new Map(menuCategories.map((category) => [category.id, category.name])),
    [menuCategories]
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
  const selectedSession = sessions.find((session) => session.table_id === selectedTableId) ?? null
  const selectedTable = tables.find((table) => table.id === selectedTableId) ?? null
  const selectedOutCheck = outChecks.find((outCheck) => outCheck.id === selectedOutCheckId) ?? null
  const searchSummary = normalizedSearchQuery
    ? `${filteredMenuItems.length} matching item${filteredMenuItems.length === 1 ? '' : 's'}`
    : `${menuItems.length} item${menuItems.length === 1 ? '' : 's'} available`

  useEffect(() => {
    setOrderType((current) => (current === 'table' && tables.length === 0 ? 'out' : current))
    setSelectedTableId((current) =>
      tables.some((table) => table.id === current)
        ? current
        : tables[0]?.id ?? ''
    )
  }, [tables])

  useEffect(() => {
    if (selectedOutCheckId && !outChecks.some((outCheck) => outCheck.id === selectedOutCheckId)) {
      setSelectedOutCheckId(null)
      setCustomerName('Guest')
      setCustomerPhone('')
    }
  }, [outChecks, selectedOutCheckId])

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
    if (!isOpen) {
      lastNavigatorScrollIdRef.current = null
      return
    }

    const container = menuResultsRef.current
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
  }, [activeMenuCategoryId, isOpen, menuCategorySections])

  useEffect(() => {
    if (!isOpen || menuCategorySections.length < 2 || !activeMenuCategoryId) return

    const container = navigatorInnerRef.current
    if (!container || lastNavigatorScrollIdRef.current === activeMenuCategoryId) return

    const pill = container.querySelector(
      `[data-category-id="${activeMenuCategoryId}"]`
    ) as HTMLElement | null
    if (!pill) return

    lastNavigatorScrollIdRef.current = activeMenuCategoryId
    pill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [activeMenuCategoryId, isOpen, menuCategorySections.length])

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

  function reset() {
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

  function addCustomItem() {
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
    setCustomItems((current) =>
      current
        .map((item) =>
          item.id === customItemId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  function selectOutCheck(outCheckId: string | null) {
    setSelectedOutCheckId(outCheckId)

    if (!outCheckId) {
      setCustomerName('Guest')
      setCustomerPhone('')
      return
    }

    const outCheck = outChecks.find((entry) => entry.id === outCheckId)
    if (!outCheck) {
      return
    }

    setCustomerName(outCheck.customer_name)
    setCustomerPhone(outCheck.customer_phone ?? '')
  }

  function jumpToMenuCategory(categoryId: string, anchorId: string) {
    const container = menuResultsRef.current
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

  async function createOrder() {
    if (orderType === 'table' && !selectedTableId) {
      setFlash({ tone: 'error', message: 'Choose a table before creating the order.' })
      return
    }

    if (orderType === 'out' && !customerName.trim()) {
      setFlash({ tone: 'error', message: 'Enter a customer name for the out check.' })
      return
    }

    if (!hasAnyOrderItems) {
      setFlash({ tone: 'error', message: 'Add at least one item to the order.' })
      return
    }

    setFlash(null)
    setIsSubmittingOrder(true)

    const result = await apiFetch<{ message?: string; receiptUrl?: string }>(
      '/api/admin/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        setIsSubmittingOrder(false)
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setIsSubmittingOrder(false)
      return
    }

    reset()
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Admin order created.'
    })
    setIsSubmittingOrder(false)
    onCreated()
  }

  return {
    tables,
    sessions,
    outChecks,
    isSubmittingOrder,
    orderType,
    setOrderType,
    selectedTableId,
    setSelectedTableId,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    selectedOutCheckId,
    selectedOutCheck,
    selectOutCheck,
    searchQuery,
    setSearchQuery,
    note,
    setNote,
    quantities,
    customItemName,
    setCustomItemName,
    customItemPrice,
    setCustomItemPrice,
    activeMenuCategoryId,
    menuResultsRef,
    navigatorInnerRef,
    filteredMenuItems,
    menuCategorySections,
    filteredMenuItemsByCategory,
    selectedItems,
    normalizedCustomItems,
    totalCents,
    hasAnyOrderItems,
    selectedSession,
    selectedTable,
    searchSummary,
    adjustQuantity,
    reset,
    addCustomItem,
    adjustCustomItemQuantity,
    jumpToMenuCategory,
    createOrder
  }
}
