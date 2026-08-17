import type { CSSProperties, FormEvent } from 'react'
import { useActionState, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PlaceOrderActionState } from '@/app/table/[tableId]/actions'
import { searchMenuItems } from '@/lib/menu-search'
import { buildQuantityKey, getDietKind, getSelectedItems } from './helpers'
import type { DietFilter, GuestOrderingExperienceProps, MenuItem, MenuItemDetail, Portion } from './types'

const initialState: PlaceOrderActionState = {
  status: 'idle'
}

export function useGuestOrdering({
  tableId,
  cafeSlug,
  categories,
  items,
  action,
  onOrderSuccess
}: GuestOrderingExperienceProps) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [dietFilter, setDietFilter] = useState<DietFilter>('all')
  const [showSuccessCard, setShowSuccessCard] = useState(false)
  const [isOrderSheetOpen, setIsOrderSheetOpen] = useState(false)
  const [isNavigatorOpen, setIsNavigatorOpen] = useState(false)
  const [itemDetailSelection, setItemDetailSelection] = useState<{
    itemId: string
    portion: Portion | null
  } | null>(null)
  const [isOrderSubmitting, setIsOrderSubmitting] = useState(false)
  const isOrderSubmittingRef = useRef(false)
  const handleOrderAction = useCallback(
    async (previousState: PlaceOrderActionState, formData: FormData) => {
      isOrderSubmittingRef.current = true
      setIsOrderSubmitting(true)

      try {
        const nextState = await action(previousState, formData)

        if (nextState.status === 'success') {
          setIsOrderSheetOpen(false)
          setIsNavigatorOpen(false)
          setItemDetailSelection(null)
        } else if (nextState.status === 'error') {
          setIsOrderSheetOpen(true)
          setItemDetailSelection(null)
        }

        return nextState
      } finally {
        isOrderSubmittingRef.current = false
        setIsOrderSubmitting(false)
      }
    },
    [action]
  )
  const [state, formAction] = useActionState(handleOrderAction, initialState)
  const hasHandledSuccessRef = useRef(false)
  const searchBarWrapRef = useRef<HTMLDivElement | null>(null)
  const floatingOrderBarRef = useRef<HTMLDivElement | null>(null)
  const orderSubmitButtonRef = useRef<HTMLButtonElement | null>(null)
  const [menuStickyOffsetPx, setMenuStickyOffsetPx] = useState(92)
  const [floatingOrderBarHeightPx, setFloatingOrderBarHeightPx] = useState(196)
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const orderFormId = `guest-order-form-${tableId}`
  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  )

  useMeasuredHeight(searchBarWrapRef, 24, setMenuStickyOffsetPx)
  useMeasuredHeight(floatingOrderBarRef, 24, setFloatingOrderBarHeightPx)

  const filteredItems = useMemo(() => {
    const searchResults = searchMenuItems(items, deferredSearchQuery, categoryNameById)

    if (dietFilter === 'all') return searchResults

    return searchResults.filter((item) =>
      getDietKind({
        description: item.description,
        dietType: item.diet_type
      }) === dietFilter
    )
  }, [categoryNameById, deferredSearchQuery, dietFilter, items])
  const filteredCategoryIds = useMemo(
    () => new Set(filteredItems.map((item) => item.category_id)),
    [filteredItems]
  )
  const categorySections = useMemo(
    () =>
      categories
        .filter((category) => filteredCategoryIds.has(category.id))
        .map((category) => ({
          ...category,
          anchorId: `menu-category-${category.id}`
        })),
    [categories, filteredCategoryIds]
  )
  const itemsByCategory = useMemo(
    () => groupItemsByCategory(categorySections, filteredItems),
    [categorySections, filteredItems]
  )
  const [activeCategoryId, setActiveCategoryId] = useState(categorySections[0]?.id ?? '')
  const selectedItems = useMemo(() => getSelectedItems(items, quantities), [items, quantities])
  const itemDetail = useMemo<MenuItemDetail | null>(() => {
    if (!itemDetailSelection) return null

    const item = items.find((candidate) => candidate.id === itemDetailSelection.itemId)
    if (!item) return null

    const portion = itemDetailSelection.portion
    const title = portion ? `${item.name} (${portion === 'half' ? 'Half' : 'Full'})` : item.name
    const priceCents =
      portion === 'half'
        ? item.half_price_cents ?? 0
        : portion === 'full'
          ? item.full_price_cents ?? 0
          : item.price_cents

    return {
      item,
      portion,
      title,
      priceCents,
      quantity: quantities[buildQuantityKey(item.id, portion)] ?? 0
    }
  }, [itemDetailSelection, items, quantities])
  const totalCents = selectedItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0
  )
  const orderLayoutStyle =
    menuStickyOffsetPx || floatingOrderBarHeightPx || selectedItems.length === 0
      ? ({
        '--menu-sticky-offset': `${menuStickyOffsetPx}px`,
        '--order-floating-offset': `${selectedItems.length > 0 ? floatingOrderBarHeightPx : 0}px`
      } as CSSProperties)
      : undefined

  useEffect(() => {
    if (!categorySections.some((category) => category.id === activeCategoryId)) {
      setActiveCategoryId(categorySections[0]?.id ?? '')
    }
  }, [activeCategoryId, categorySections])

  useActiveCategoryScroll(categorySections, activeCategoryId, menuStickyOffsetPx, setActiveCategoryId)
  useCategoryIntersection(categorySections, setActiveCategoryId)

  useEffect(() => {
    if (state.status === 'success') {
      if (hasHandledSuccessRef.current) {
        return
      }

      hasHandledSuccessRef.current = true
      setQuantities({})
      setNote('')
      setShowSuccessCard(true)
      setIsOrderSheetOpen(false)
      setIsNavigatorOpen(false)
      setItemDetailSelection(null)
      const timeout = window.setTimeout(() => {
        if (!onOrderSuccess?.()) {
          const ordersPath = cafeSlug
            ? `/c/${cafeSlug}/table/${tableId}/orders?placed=1`
            : `/table/${tableId}/orders?placed=1`

          router.push(ordersPath)
        }
      }, 900)

      return () => window.clearTimeout(timeout)
    }

    if (state.status === 'error') {
      hasHandledSuccessRef.current = false
      setShowSuccessCard(false)
      setIsOrderSheetOpen(true)
      setItemDetailSelection(null)
      return
    }

    hasHandledSuccessRef.current = false
  }, [cafeSlug, onOrderSuccess, router, state, tableId])

  useEffect(() => {
    if (selectedItems.length > 0 && state.status === 'success') {
      hasHandledSuccessRef.current = false
      setShowSuccessCard(false)
    }
  }, [selectedItems.length, state.status])

  useEffect(() => {
    if (!categorySections.length) {
      setActiveCategoryId('')
      return
    }

    setActiveCategoryId((current) =>
      categorySections.some((category) => category.id === current)
        ? current
        : categorySections[0].id
    )
  }, [categorySections])

  useEffect(() => {
    if (isOrderSheetOpen) {
      setIsNavigatorOpen(false)
      setItemDetailSelection(null)
    }
  }, [isOrderSheetOpen])

  useEffect(() => {
    if (isNavigatorOpen) {
      setIsOrderSheetOpen(false)
      setItemDetailSelection(null)
    }
  }, [isNavigatorOpen])

  function openItemDetail(itemId: string, portion: Portion | null) {
    setIsOrderSheetOpen(false)
    setIsNavigatorOpen(false)
    setItemDetailSelection({ itemId, portion })
  }

  function adjustQuantity(itemId: string, delta: number) {
    updateQuantity(buildQuantityKey(itemId), delta)
  }

  function adjustPortionQuantity(itemId: string, portion: Portion, delta: number) {
    updateQuantity(buildQuantityKey(itemId, portion), delta)
  }

  function updateQuantity(key: string, delta: number) {
    setQuantities((current) => {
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

  function jumpToCategory(categoryId: string, anchorId: string) {
    document.getElementById(anchorId)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
    setActiveCategoryId(categoryId)
    setIsNavigatorOpen(false)
  }

  function handleOrderSubmit(event: FormEvent<HTMLFormElement>) {
    if (isOrderSubmittingRef.current) {
      event.preventDefault()
      return
    }

    isOrderSubmittingRef.current = true
    setIsOrderSubmitting(true)
  }

  function submitOrder() {
    orderSubmitButtonRef.current?.click()
  }

  return {
    activeCategoryId,
    adjustPortionQuantity,
    adjustQuantity,
    categorySections,
    floatingOrderBarRef,
    formAction,
    dietFilter,
    isNavigatorOpen,
    isOrderSheetOpen,
    isOrderSubmitting,
    itemDetail,
    itemsByCategory,
    jumpToCategory,
    note,
    orderFormId,
    orderSubmitButtonRef,
    openItemDetail,
    handleOrderSubmit,
    orderLayoutStyle,
    quantities,
    searchBarWrapRef,
    searchQuery,
    selectedItems,
    setItemDetailSelection,
    setIsNavigatorOpen,
    setIsOrderSheetOpen,
    setDietFilter,
    setNote,
    setSearchQuery,
    setShowSuccessCard,
    submitOrder,
    showSuccessCard,
    state,
    totalCents
  }
}

function groupItemsByCategory(categorySections: Array<{ id: string }>, filteredItems: MenuItem[]) {
  const map = new Map<string, MenuItem[]>(
    categorySections.map((category) => [category.id, []])
  )

  for (const item of filteredItems) {
    const list = map.get(item.category_id)
    if (list) {
      list.push(item)
    } else {
      map.set(item.category_id, [item])
    }
  }

  return map
}

function useMeasuredHeight(
  ref: React.RefObject<HTMLElement | null>,
  paddingPx: number,
  onHeightChange: (height: number) => void
) {
  useEffect(() => {
    const element = ref.current
    if (!element) return

    const updateHeight = () => {
      const height = element.getBoundingClientRect().height
      onHeightChange(Math.round(height + paddingPx))
    }

    updateHeight()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateHeight)
      return () => window.removeEventListener('resize', updateHeight)
    }

    const observer = new ResizeObserver(updateHeight)
    observer.observe(element)
    return () => observer.disconnect()
  }, [onHeightChange, paddingPx, ref])
}

function useActiveCategoryScroll(
  categorySections: Array<{ id: string; anchorId: string }>,
  activeCategoryId: string,
  menuStickyOffsetPx: number,
  setActiveCategoryId: (categoryId: string) => void
) {
  useEffect(() => {
    if (categorySections.length < 2) return

    const categoriesWithElements = categorySections
      .map((category) => ({
        id: category.id,
        element: document.getElementById(category.anchorId)
      }))
      .filter(
        (entry): entry is { id: string; element: HTMLElement } => entry.element instanceof HTMLElement
      )

    if (categoriesWithElements.length < 2) return

    const triggerPx = 24
    let rafId: number | null = null

    const updateActiveCategory = () => {
      rafId = null
      let bestId: string | null = null
      let bestTop = Number.NEGATIVE_INFINITY
      let closestPositiveId: string | null = null
      let closestPositiveTop = Number.POSITIVE_INFINITY

      for (const entry of categoriesWithElements) {
        const top = entry.element.getBoundingClientRect().top - menuStickyOffsetPx

        if (top <= triggerPx && top > bestTop) {
          bestTop = top
          bestId = entry.id
        } else if (top > triggerPx && top < closestPositiveTop) {
          closestPositiveTop = top
          closestPositiveId = entry.id
        }
      }

      const nextId = bestId ?? closestPositiveId ?? categorySections[0]?.id ?? ''
      if (nextId && nextId !== activeCategoryId) {
        setActiveCategoryId(nextId)
      }
    }

    const handleScroll = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(updateActiveCategory)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()

    return () => {
      window.removeEventListener('scroll', handleScroll)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [activeCategoryId, categorySections, menuStickyOffsetPx, setActiveCategoryId])
}

function useCategoryIntersection(
  categorySections: Array<{ id: string; anchorId: string }>,
  setActiveCategoryId: (categoryId: string) => void
) {
  useEffect(() => {
    if (!categorySections.length) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio)

        if (!visibleEntries[0]) {
          return
        }

        const nextCategoryId = visibleEntries[0].target.getAttribute('data-category-id')
        if (nextCategoryId) {
          setActiveCategoryId(nextCategoryId)
        }
      },
      {
        rootMargin: '-15% 0px -55% 0px',
        threshold: [0.2, 0.35, 0.5, 0.75]
      }
    )

    for (const category of categorySections) {
      const element = document.getElementById(category.anchorId)
      if (element) {
        observer.observe(element)
      }
    }

    return () => observer.disconnect()
  }, [categorySections, setActiveCategoryId])
}
