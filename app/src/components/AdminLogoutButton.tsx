'use client'

import { useState } from 'react'
import { Button, ButtonSpinner } from '@/components/ui/button'
import { signOutAdmin } from '@/lib/admin-session-client'

export default function AdminLogoutButton() {
  const [isPending, setIsPending] = useState(false)

  async function handleLogout() {
    setIsPending(true)
    await signOutAdmin()
  }

  return (
    <Button
      variant="secondary"
      size="form"
      className="md:w-auto"
      type="button"
      onClick={handleLogout}
      disabled={isPending}
      aria-busy={isPending}
      data-loading={isPending ? 'true' : undefined}
    >
      {isPending ? (
        <>
          <ButtonSpinner />
          Signing out...
        </>
      ) : (
        'Sign out'
      )}
    </Button>
  )
}
