import { useMemo, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { fetchAdminTabDetailData, fetchAdminTabsData } from '@/lib/admin-api-client'
import { centsToInput, parsePriceToCents } from './helpers'
import type { AdminTabsClientProps, FlashState } from './types'

export function useAdminTabs({ initialData, initialDetail }: AdminTabsClientProps) {
  const [data, setData] = useState(initialData)
  const [detail, setDetail] = useState(initialDetail)
  const [flash, setFlash] = useState<FlashState | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isPaymentOpen, setIsPaymentOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [paymentAmount, setPaymentAmount] = useState(() =>
    initialDetail ? centsToInput(initialDetail.tab.due_cents) : ''
  )

  const totalDue = useMemo(
    () => data?.tabs.reduce((sum, tab) => sum + tab.due_cents, 0) ?? 0,
    [data]
  )

  async function refreshTabs() {
    const nextData = await fetchAdminTabsData()

    if (nextData) {
      setData(nextData)
    }
  }

  async function refreshDetail(tabId: string) {
    const nextDetail = await fetchAdminTabDetailData(tabId)

    if (nextDetail) {
      setDetail(nextDetail)
      setPaymentAmount(centsToInput(nextDetail.tab.due_cents))
    }
  }

  function openPaymentDialog() {
    if (!detail) return

    setPaymentAmount(centsToInput(detail.tab.due_cents))
    setIsPaymentOpen(true)
  }

  async function createTab() {
    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()

    if (!trimmedName) {
      setFlash({ tone: 'error', message: 'Enter a tab account name.' })
      return
    }

    if (!trimmedPhone) {
      setFlash({ tone: 'error', message: 'Enter a phone number.' })
      return
    }

    setIsCreating(true)
    setFlash(null)

    const result = await apiFetch<{ message?: string }>(
      '/api/admin/tabs',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone
        })
      },
      'Could not create tab account.'
    )

    setIsCreating(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setName('')
    setPhone('')
    setIsCreateOpen(false)
    setFlash({ tone: 'success', message: result.data?.message ?? 'Tab account created.' })
    await refreshTabs()
  }

  async function recordPayment() {
    if (!detail) return

    const amountCents = parsePriceToCents(paymentAmount)

    if (amountCents === null) {
      setFlash({ tone: 'error', message: 'Enter a valid payment amount.' })
      return
    }

    setIsPaying(true)
    setFlash(null)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/tabs/${detail.tab.id}/payments`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountCents })
      },
      'Could not record tab payment.'
    )

    setIsPaying(false)

    if (!result.ok) {
      setFlash({ tone: 'error', message: result.message })
      return
    }

    setIsPaymentOpen(false)
    setFlash({ tone: 'success', message: result.data?.message ?? 'Tab payment recorded.' })
    await refreshDetail(detail.tab.id)
  }

  return {
    data,
    detail,
    flash,
    isCreateOpen,
    isCreating,
    isPaymentOpen,
    isPaying,
    name,
    paymentAmount,
    phone,
    setIsCreateOpen,
    setIsPaymentOpen,
    setName,
    setPaymentAmount,
    setPhone,
    totalDue,
    actions: {
      createTab,
      openPaymentDialog,
      recordPayment
    }
  }
}
