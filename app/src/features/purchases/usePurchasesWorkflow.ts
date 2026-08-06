import { useMemo, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import type {
  AdminPurchase,
  AdminPurchaseItem,
  AdminPurchasesData,
  AdminVendor
} from '@/lib/admin-data'
import {
  centsToInput,
  createBlankLine,
  createDraft,
  createLocalId,
  getLineTotalCents,
  getLineUnitPriceCents,
  parsePriceToCents
} from './helpers'
import type { ActiveCreatePanel, FlashState, PurchaseLineDraft, RemovePurchaseTarget } from './types'

export function usePurchasesWorkflow(initialData: AdminPurchasesData) {
  const [data, setData] = useState(initialData)
  const [draft, setDraft] = useState(() => createDraft(initialData.vendors))
  const [flash, setFlash] = useState<FlashState | null>(null)
  const [activeCreatePanel, setActiveCreatePanel] = useState<ActiveCreatePanel>(null)
  const [isSavingPurchase, setIsSavingPurchase] = useState(false)
  const [isAddingVendor, setIsAddingVendor] = useState(false)
  const [isAddingItem, setIsAddingItem] = useState(false)
  const [isLoadingPage, setIsLoadingPage] = useState(false)
  const [isRemovingPurchase, setIsRemovingPurchase] = useState(false)
  const [pendingToggleKey, setPendingToggleKey] = useState<string | null>(null)
  const [removePurchaseTarget, setRemovePurchaseTarget] = useState<RemovePurchaseTarget | null>(null)
  const [vendorName, setVendorName] = useState('')
  const [vendorPhone, setVendorPhone] = useState('')
  const [vendorAddress, setVendorAddress] = useState('')
  const [itemName, setItemName] = useState('')

  const activeVendors = useMemo(
    () => data.vendors.filter((vendor) => vendor.is_active),
    [data.vendors]
  )
  const activePurchaseItems = useMemo(
    () => data.purchaseItems.filter((item) => item.is_active),
    [data.purchaseItems]
  )
  const draftTotals = useMemo(() => {
    const subtotalCents = draft.lines.reduce((sum, line) => {
      const lineTotalCents = getLineTotalCents(line)

      return lineTotalCents === null ? sum : sum + lineTotalCents
    }, 0)
    const taxCents = parsePriceToCents(draft.tax)
    const discountCents = parsePriceToCents(draft.discount)

    return {
      subtotalCents,
      taxCents: taxCents ?? 0,
      discountCents: discountCents ?? 0,
      totalCents: Math.max(0, subtotalCents + (taxCents ?? 0) - (discountCents ?? 0))
    }
  }, [draft.discount, draft.lines, draft.tax])
  const showPurchaseForm = activeCreatePanel === 'purchase' || Boolean(draft.editingPurchaseId)

  function resetDraft(nextData = data) {
    setDraft(createDraft(nextData.vendors))
  }

  function openCreatePanel(panel: Exclude<ActiveCreatePanel, null>) {
    setFlash(null)
    setActiveCreatePanel(panel)

    if (panel === 'purchase') {
      resetDraft()
    }

    if (panel === 'vendor') {
      setVendorName('')
      setVendorPhone('')
      setVendorAddress('')
    }

    if (panel === 'item') {
      setItemName('')
    }
  }

  function closePurchaseForm() {
    resetDraft()
    setActiveCreatePanel(null)
  }

  function closeCreatePanel() {
    setActiveCreatePanel(null)
  }

  async function refreshPurchasesData() {
    const query = typeof window === 'undefined' ? '' : window.location.search
    const result = await apiFetch<AdminPurchasesData>(
      `/api/admin/purchases${query}`,
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not refresh purchases.'
    )

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return null
    }

    setData(result.data)
    return result.data
  }

  async function loadPurchasesPage(input: { page: number; pageSize: number }) {
    const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)

    params.set('page', String(input.page))
    params.set('pageSize', String(input.pageSize))
    setIsLoadingPage(true)
    setFlash(null)

    const result = await apiFetch<AdminPurchasesData>(
      `/api/admin/purchases?${params.toString()}`,
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load purchases.'
    )

    setIsLoadingPage(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData(result.data)

    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `${window.location.pathname}?${params.toString()}`)
    }
  }

  function updateDraft(updates: Partial<typeof draft>) {
    setDraft((current) => ({ ...current, ...updates }))
  }

  function updateLine(localId: string, updates: Partial<PurchaseLineDraft>) {
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.localId === localId
          ? {
            ...line,
            ...updates
          }
          : line
      )
    }))
  }

  function addLine() {
    setDraft((current) => ({
      ...current,
      lines: [...current.lines, createBlankLine()]
    }))
  }

  function removeLine(localId: string) {
    setDraft((current) => ({
      ...current,
      lines:
        current.lines.length > 1
          ? current.lines.filter((line) => line.localId !== localId)
          : current.lines
    }))
  }

  function editPurchase(purchase: AdminPurchase) {
    setFlash(null)
    setActiveCreatePanel('purchase')
    setDraft({
      editingPurchaseId: purchase.id,
      vendorId: purchase.vendor_id,
      purchaseDate: purchase.purchase_date,
      invoiceNumber: purchase.invoice_number ?? '',
      paymentStatus: purchase.payment_status,
      paymentMethod: purchase.payment_method ?? '',
      notes: purchase.notes ?? '',
      tax: purchase.tax_cents ? centsToInput(purchase.tax_cents) : '',
      discount: purchase.discount_cents ? centsToInput(purchase.discount_cents) : '',
      lines:
        purchase.lines.length > 0
          ? purchase.lines.map((line) => ({
            localId: createLocalId(),
            purchaseItemId: line.purchase_item_id,
            quantity: String(line.quantity),
            unit: line.unit,
            unitPrice: centsToInput(line.unit_price_cents),
            totalPrice: centsToInput(line.line_total_cents)
          }))
          : [createBlankLine()]
    })
  }

  async function addVendor() {
    const name = vendorName.trim()

    if (!name) {
      setFlash({ tone: 'error', message: 'Enter a vendor name.' })
      return
    }

    setIsAddingVendor(true)
    setFlash(null)

    const result = await apiFetch<{ vendor: AdminVendor; message?: string }>(
      '/api/admin/vendors',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: vendorPhone,
          address: vendorAddress
        })
      },
      'Could not add vendor.'
    )

    setIsAddingVendor(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData((current) => ({
      ...current,
      vendors: [result.data.vendor, ...current.vendors]
    }))
    setDraft((current) => ({
      ...current,
      vendorId: result.data.vendor.id
    }))
    setVendorName('')
    setVendorPhone('')
    setVendorAddress('')
    setActiveCreatePanel(null)
    setFlash({ tone: 'success', message: result.data.message ?? 'Vendor added.' })
  }

  async function addPurchaseItem() {
    const name = itemName.trim()

    if (!name) {
      setFlash({ tone: 'error', message: 'Enter an item name.' })
      return
    }

    setIsAddingItem(true)
    setFlash(null)

    const result = await apiFetch<{ purchaseItem: AdminPurchaseItem; message?: string }>(
      '/api/admin/purchase-items',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      },
      'Could not add purchase item.'
    )

    setIsAddingItem(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData((current) => ({
      ...current,
      purchaseItems: [result.data.purchaseItem, ...current.purchaseItems]
    }))
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line, index) =>
        index === current.lines.length - 1 && !line.purchaseItemId
          ? {
            ...line,
            purchaseItemId: result.data.purchaseItem.id,
            unit: 'pcs'
          }
          : line
      )
    }))
    setItemName('')
    setActiveCreatePanel(null)
    setFlash({ tone: 'success', message: result.data.message ?? 'Purchase item added.' })
  }

  async function toggleVendor(vendor: AdminVendor) {
    const key = `vendor-${vendor.id}`
    setPendingToggleKey(key)
    setFlash(null)

    const result = await apiFetch<{ vendor: AdminVendor; message?: string }>(
      `/api/admin/vendors/${vendor.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !vendor.is_active })
      },
      'Could not update vendor.'
    )

    setPendingToggleKey(null)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData((current) => ({
      ...current,
      vendors: current.vendors.map((entry) =>
        entry.id === result.data.vendor.id ? result.data.vendor : entry
      )
    }))
    setFlash({ tone: 'success', message: result.data.message ?? 'Vendor updated.' })
  }

  async function togglePurchaseItem(purchaseItem: AdminPurchaseItem) {
    const key = `item-${purchaseItem.id}`
    setPendingToggleKey(key)
    setFlash(null)

    const result = await apiFetch<{ purchaseItem: AdminPurchaseItem; message?: string }>(
      `/api/admin/purchase-items/${purchaseItem.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !purchaseItem.is_active })
      },
      'Could not update purchase item.'
    )

    setPendingToggleKey(null)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData((current) => ({
      ...current,
      purchaseItems: current.purchaseItems.map((entry) =>
        entry.id === result.data.purchaseItem.id ? result.data.purchaseItem : entry
      )
    }))
    setFlash({ tone: 'success', message: result.data.message ?? 'Purchase item updated.' })
  }

  async function removePurchase() {
    if (!removePurchaseTarget) {
      return
    }

    setIsRemovingPurchase(true)
    setFlash(null)

    const result = await apiFetch<{ purchaseId: string; message?: string }>(
      `/api/admin/purchases/${removePurchaseTarget.id}`,
      { method: 'DELETE' },
      'Could not remove purchase.'
    )

    setIsRemovingPurchase(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setData((current) => ({
      ...current,
      purchases: current.purchases.filter((purchase) => purchase.id !== removePurchaseTarget.id)
    }))
    setRemovePurchaseTarget(null)
    setFlash({ tone: 'success', message: result.data.message ?? 'Purchase removed.' })
  }

  async function savePurchase() {
    setIsSavingPurchase(true)
    setFlash(null)

    const isEditing = Boolean(draft.editingPurchaseId)
    const result = await apiFetch<{ purchaseId: string; message?: string }>(
      isEditing ? `/api/admin/purchases/${draft.editingPurchaseId}` : '/api/admin/purchases',
      {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: draft.vendorId,
          purchaseDate: draft.purchaseDate,
          invoiceNumber: draft.invoiceNumber,
          paymentStatus: draft.paymentStatus,
          paymentMethod: draft.paymentMethod || null,
          notes: draft.notes,
          taxCents: parsePriceToCents(draft.tax),
          discountCents: parsePriceToCents(draft.discount),
          lines: draft.lines.map((line) => ({
            purchaseItemId: line.purchaseItemId,
            quantity: line.quantity,
            unit: line.unit,
            unitPriceCents: getLineUnitPriceCents(line)
          }))
        })
      },
      isEditing ? 'Could not update purchase.' : 'Could not save purchase.'
    )

    setIsSavingPurchase(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    const refreshedData = await refreshPurchasesData()
    resetDraft(refreshedData ?? data)
    setActiveCreatePanel(null)
    setFlash({ tone: 'success', message: result.data.message ?? 'Purchase saved.' })
  }

  return {
    activeCreatePanel,
    activePurchaseItems,
    activeVendors,
    closeCreatePanel,
    closePurchaseForm,
    data,
    draft,
    draftTotals,
    flash,
    isAddingItem,
    isAddingVendor,
    isLoadingPage,
    isRemovingPurchase,
    isSavingPurchase,
    itemName,
    pendingToggleKey,
    removePurchase,
    removePurchaseTarget,
    setItemName,
    setRemovePurchaseTarget,
    setVendorAddress,
    setVendorName,
    setVendorPhone,
    showPurchaseForm,
    updateDraft,
    updateLine,
    vendorAddress,
    vendorName,
    vendorPhone,
    actions: {
      addLine,
      addPurchaseItem,
      addVendor,
      editPurchase,
      loadPurchasesPage,
      openCreatePanel,
      removeLine,
      savePurchase,
      togglePurchaseItem,
      toggleVendor
    }
  }
}
