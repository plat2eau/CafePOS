'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { useTonePreview } from '@/features/admin-notifier/useTonePreview'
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
  adminNotificationToneOptions,
  defaultNewOrderTonePreference,
  newOrderSoundPreferenceEventName,
  newOrderSoundPreferenceStorageKey,
  newOrderTonePreferenceEventName,
  newOrderTonePreferenceStorageKey,
  readNewOrderSoundPreference,
  readNewOrderTonePreference,
  writeNewOrderSoundPreference,
  writeNewOrderTonePreference,
  type AdminNotificationToneId
} from '@/lib/admin-notification-preferences'
import {
  colorSchemeStorageKey,
  defaultColorScheme,
  type ColorSchemeId
} from '@/lib/color-schemes'

export type AdminProfileMenuAuth = {
  avatarUrl?: string | null
  canSwitchCafe?: boolean
  displayName: string | null
  email: string | null
}

type AdminProfileMenuProps = {
  auth: AdminProfileMenuAuth | null
  cafe?: {
    id: string
    name: string
    role: string
    slug: string
    status: string
  } | null
  canSwitchCafe?: boolean
}

export default function AdminProfileMenu({
  auth,
  cafe = null,
  canSwitchCafe = false
}: AdminProfileMenuProps) {
  const { previewTone, stopPreview } = useTonePreview()
  const [isPending, setIsPending] = useState(false)
  const [isNewOrderSoundEnabled, setIsNewOrderSoundEnabled] = useState(true)
  const [selectedToneId, setSelectedToneId] =
    useState<AdminNotificationToneId>(defaultNewOrderTonePreference)
  const [selectedScheme, setSelectedScheme] = useState<ColorSchemeId>(defaultColorScheme)
  const userName = auth?.displayName?.trim() || auth?.email?.trim() || 'Staff'
  const avatarUrl = auth?.avatarUrl?.trim() || '/default-admin-avatar.svg'
  const isDarkMode = selectedScheme === 'dark'

  useEffect(() => {
    function syncNotificationPreferences() {
      setIsNewOrderSoundEnabled(readNewOrderSoundPreference())
      setSelectedToneId(readNewOrderTonePreference())
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === newOrderSoundPreferenceStorageKey ||
        event.key === newOrderTonePreferenceStorageKey
      ) {
        syncNotificationPreferences()
      }
    }

    syncNotificationPreferences()
    setSelectedScheme(
      (document.documentElement.dataset.colorScheme as ColorSchemeId | undefined) ??
        defaultColorScheme
    )

    window.addEventListener(newOrderSoundPreferenceEventName, syncNotificationPreferences)
    window.addEventListener(newOrderTonePreferenceEventName, syncNotificationPreferences)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener(newOrderSoundPreferenceEventName, syncNotificationPreferences)
      window.removeEventListener(newOrderTonePreferenceEventName, syncNotificationPreferences)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  async function handleLogout() {
    stopPreview()
    setIsPending(true)
    await signOutAdmin()
  }

  function toggleColorScheme() {
    const nextScheme: ColorSchemeId = isDarkMode ? 'light' : 'dark'

    document.documentElement.dataset.colorScheme = nextScheme
    window.localStorage.setItem(colorSchemeStorageKey, nextScheme)
    setSelectedScheme(nextScheme)
  }

  function toggleNewOrderSound() {
    const nextValue = !isNewOrderSoundEnabled

    writeNewOrderSoundPreference(nextValue)
    setIsNewOrderSoundEnabled(nextValue)
  }

  function changeOrderNoticeTone(toneId: AdminNotificationToneId) {
    writeNewOrderTonePreference(toneId)
    setSelectedToneId(toneId)
    previewTone(toneId)
  }

  function clearSelectedCafe() {
    window.localStorage.removeItem(selectedAdminCafeStorageKey)
  }

  if (!auth) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="adminProfileMenuTrigger" aria-label={`Open workspace menu for ${userName}`}>
        <span
          className="adminProfileMenuAvatar"
          aria-hidden="true"
          style={{ backgroundImage: `url("${avatarUrl}")` }}
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="adminProfileMenuPanel" aria-label="Workspace menu">
        <DropdownMenuLabel className="adminProfileMenuGreeting">
          Hello, {userName}
        </DropdownMenuLabel>
        {cafe ? (
          <section className="adminProfileMenuCafe" aria-label="Workspace info">
            <span>Current workspace</span>
            <strong>{cafe.name}</strong>
            <dl className="adminProfileMenuCafeDetails">
              <div>
                <dt>ID</dt>
                <dd>{cafe.id}</dd>
              </div>
              <div>
                <dt>Slug</dt>
                <dd>{cafe.slug}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{cafe.status}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{cafe.role}</dd>
              </div>
            </dl>
          </section>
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
          className="adminProfileMenuItem"
          onSelect={(event) => {
            event.preventDefault()
            toggleNewOrderSound()
          }}
        >
          <span>New order sound</span>
          <span className="adminProfileMenuItemValue">
            {isNewOrderSoundEnabled ? 'On' : 'Off'}
          </span>
        </DropdownMenuItem>
        <DropdownMenuLabel className="adminProfileMenuSectionLabel">
          Order notice tone
        </DropdownMenuLabel>
        {adminNotificationToneOptions.map((tone) => {
          const isSelected = selectedToneId === tone.id

          return (
            <DropdownMenuItem
              key={tone.id}
              className="adminProfileMenuItem adminProfileMenuToneItem"
              role="menuitemradio"
              aria-checked={isSelected}
              aria-label={`Use ${tone.label} order notice tone`}
              onSelect={(event) => {
                event.preventDefault()
                changeOrderNoticeTone(tone.id)
              }}
            >
              <span>{tone.label}</span>
              <span className="adminProfileMenuToneIndicator">
                {isSelected ? <Check className="size-4" aria-hidden="true" /> : null}
              </span>
            </DropdownMenuItem>
          )
        })}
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
