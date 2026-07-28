'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ButtonSpinner } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { signOutAdmin } from '@/lib/admin-session-client'
import { selectedAdminCafeStorageKey } from '@/lib/admin-cafe-selection'
import {
  colorSchemeStorageKey,
  defaultColorScheme,
  type ColorSchemeId
} from '@/lib/color-schemes'

export type AdminProfileMenuAuth = {
  canSwitchCafe?: boolean
  displayName: string | null
  email: string | null
}

type AdminProfileMenuProps = {
  auth: AdminProfileMenuAuth | null
  canSwitchCafe?: boolean
  currentCafeName?: string | null
}

export default function AdminProfileMenu({
  auth,
  canSwitchCafe = false,
  currentCafeName = null
}: AdminProfileMenuProps) {
  const [isPending, setIsPending] = useState(false)
  const [selectedScheme, setSelectedScheme] = useState<ColorSchemeId>(defaultColorScheme)
  const userName = auth?.displayName?.trim() || auth?.email?.trim() || 'Staff'
  const isDarkMode = selectedScheme === 'dark'

  useEffect(() => {
    setSelectedScheme(
      (document.documentElement.dataset.colorScheme as ColorSchemeId | undefined) ??
        defaultColorScheme
    )
  }, [])

  async function handleLogout() {
    setIsPending(true)
    await signOutAdmin()
  }

  function toggleColorScheme() {
    const nextScheme: ColorSchemeId = isDarkMode ? 'light' : 'dark'

    document.documentElement.dataset.colorScheme = nextScheme
    window.localStorage.setItem(colorSchemeStorageKey, nextScheme)
    setSelectedScheme(nextScheme)
  }

  function clearSelectedCafe() {
    window.localStorage.removeItem(selectedAdminCafeStorageKey)
  }

  if (!auth) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="adminProfileMenuTrigger" aria-label={`Open profile menu for ${userName}`}>
        <Image
          className="adminProfileMenuAvatar"
          src="/default-admin-avatar.svg"
          alt=""
          width={44}
          height={44}
          priority
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="adminProfileMenuPanel" aria-label="Admin profile menu">
        <DropdownMenuLabel className="adminProfileMenuGreeting">
          Hello, {userName}
        </DropdownMenuLabel>
        {currentCafeName ? (
          <p className="adminProfileMenuCafe" role="none">
            <span>Current cafe</span>
            <strong>{currentCafeName}</strong>
          </p>
        ) : null}
        {canSwitchCafe ? (
          <DropdownMenuItem asChild className="adminProfileMenuItem">
            <Link href="/admin/cafe" onClick={clearSelectedCafe}>
              Switch cafe
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          className="adminProfileMenuItem"
          onSelect={(event) => {
            event.preventDefault()
            toggleColorScheme()
          }}
        >
          <span>App mode</span>
          <span className="adminProfileMenuItemValue">
            {isDarkMode ? 'Dark' : 'Light'}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="adminProfileMenuSignOut"
          onSelect={(event) => {
            event.preventDefault()
            void handleLogout()
          }}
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
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
