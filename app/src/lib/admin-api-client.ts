'use client'

import { apiFetch } from '@/lib/api-client'
import type { AdminOverviewData, AdminTabDetailData, AdminTabsData } from '@/lib/admin-data'

let overviewRequest: Promise<AdminOverviewData | null> | null = null
let tabsRequest: Promise<AdminTabsData | null> | null = null
const tabDetailRequests = new Map<string, Promise<AdminTabDetailData | null>>()

function dedupe<T>(current: Promise<T> | null, createRequest: () => Promise<T>) {
  return current ?? createRequest()
}

export function fetchAdminOverviewData() {
  overviewRequest = dedupe(overviewRequest, async () => {
    const result = await fetchAdminOverviewResult()
    return result.ok ? result.data : null
  }).finally(() => {
    overviewRequest = null
  })

  return overviewRequest
}

export function fetchAdminOverviewResult() {
  return apiFetch<AdminOverviewData>(
    '/api/admin/overview',
    {
      method: 'GET',
      cache: 'no-store'
    },
    'Could not refresh admin overview data.'
  )
}

export function fetchAdminTabsData() {
  tabsRequest = dedupe(tabsRequest, async () => {
    const result = await apiFetch<AdminTabsData>(
      '/api/admin/tabs',
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load tab accounts.'
    )

    return result.ok ? result.data : null
  }).finally(() => {
    tabsRequest = null
  })

  return tabsRequest
}

export function fetchAdminTabDetailData(tabId: string) {
  const existing = tabDetailRequests.get(tabId)

  if (existing) {
    return existing
  }

  const request = apiFetch<AdminTabDetailData>(
    `/api/admin/tabs/${encodeURIComponent(tabId)}`,
    {
      method: 'GET',
      cache: 'no-store'
    },
    'Could not refresh tab.'
  )
    .then((result) => (result.ok ? result.data : null))
    .finally(() => {
      tabDetailRequests.delete(tabId)
    })

  tabDetailRequests.set(tabId, request)
  return request
}
