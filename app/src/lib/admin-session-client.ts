'use client'

import { apiFetch } from '@/lib/api-client'
import { closeLiveConnection, getAdminLiveTicketPath } from '@/lib/live-client'

let signOutRequest: Promise<void> | null = null

export function signOutAdmin() {
  if (!signOutRequest) {
    signOutRequest = signOutAdminOnce().finally(() => {
      signOutRequest = null
    })
  }

  return signOutRequest
}

async function signOutAdminOnce() {
  closeLiveConnection(getAdminLiveTicketPath())

  await apiFetch<{ ok: boolean }>(
    '/api/admin/session',
    {
      method: 'DELETE'
    },
    'Could not clear the admin session.'
  )

  window.location.replace('/admin/login')
}

