'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import type { CafeAccount, CafeColorScheme } from '@cafepos/backend-contract'
import { CafeColorSchemeProvider } from '@/components/CafeColorSchemeProvider'
import AdminProfileMenu, { type AdminProfileMenuAuth } from '@/components/AdminProfileMenu'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'
import { ButtonSpinner } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import {
  adminShellNavGroups,
  canSeeAdminShellItem,
  type AdminShellRole
} from '@/features/admin-shell/navigation'
import { AdminLimitWarningBar } from '@/features/admin-shell/AdminLimitWarningBar'
import { platformBranding } from '@/lib/platform-branding'

type AdminShellCafe = {
  id: string
  logoUrl?: string | null
  logoLightUrl?: string | null
  logoDarkUrl?: string | null
  lightColorScheme?: CafeColorScheme | null
  darkColorScheme?: CafeColorScheme | null
  name: string
  planCode?: string | null
  planIsActive?: boolean | null
  planName?: string | null
  role: AdminShellRole
  slug: string
  status: string
}

type AdminShellProps = {
  activeCafe: AdminShellCafe | null
  auth: AdminProfileMenuAuth | null
  children: ReactNode
  hasLiveSync?: boolean
  usage?: CafeAccount['usage'] | null
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function AdminShellIdleStatus() {
  return <span className="adminShellStatus" data-state="idle">Workspace ready</span>
}

function AdminShellLiveStatus() {
  const router = useRouter()
  const sync = useAdminLiveSync()
  const status = sync.error ? 'Sync issue' : sync.isLoading ? 'Syncing' : 'Live'
  const state = sync.error ? 'error' : sync.isLoading ? 'loading' : 'online'

  function refreshAppData() {
    router.refresh()
    void sync.refreshOverview()
  }

  return (
    <span className="adminShellLiveControls">
      <span className="adminShellStatus" data-state={state}>{status}</span>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="adminShellRefreshButton"
              aria-label="Refresh app data"
              data-state={state}
              disabled={sync.isLoading}
              onClick={refreshAppData}
            >
              {sync.isLoading ? (
                <ButtonSpinner className="size-4" />
              ) : (
                <RefreshCw aria-hidden="true" className="size-4" strokeWidth={2.25} />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>Refresh app data</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </span>
  )
}

function getCafeLogoSources(activeCafe: AdminShellCafe | null) {
  if (!activeCafe?.logoLightUrl && !activeCafe?.logoDarkUrl && !activeCafe?.logoUrl) {
    return null
  }

  return {
    dark: activeCafe.logoLightUrl ?? activeCafe.logoUrl ?? activeCafe.logoDarkUrl ?? '',
    light: activeCafe.logoDarkUrl ?? activeCafe.logoUrl ?? activeCafe.logoLightUrl ?? ''
  }
}

export function AdminShell({
  activeCafe,
  auth,
  children,
  hasLiveSync = false,
  usage = null
}: AdminShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const isLoginPage = pathname === '/admin/login' || pathname.startsWith('/admin/login/')
  const isCafeSelectionPage = pathname === '/admin/cafe' || pathname.startsWith('/admin/cafe/')
  const hasActivePlan = Boolean(activeCafe?.planCode && activeCafe.planIsActive)
  const hasSidebar = Boolean(activeCafe && hasActivePlan && !isCafeSelectionPage)
  const visibleGroups = useMemo(
    () =>
      activeCafe && hasActivePlan
        ? adminShellNavGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) => canSeeAdminShellItem(activeCafe.role, item))
            }))
            .filter((group) => group.items.length > 0)
        : [],
    [activeCafe, hasActivePlan]
  )
  const cafeLogoSources = getCafeLogoSources(activeCafe)

  useEffect(() => {
    for (const group of visibleGroups) {
      for (const item of group.items) {
        router.prefetch(item.href)
      }
    }
  }, [router, visibleGroups])

  if (isLoginPage) {
    return children
  }

  return (
    <div className="adminShell" data-sidebar={hasSidebar ? 'true' : undefined}>
      {activeCafe ? (
        <CafeColorSchemeProvider
          lightColorScheme={activeCafe.lightColorScheme}
          darkColorScheme={activeCafe.darkColorScheme}
        />
      ) : null}
      {hasSidebar ? (
        <aside className="adminShellSidebar" aria-label="Admin sections">
          <Link
            className="adminShellLogo"
            href="/admin/orders"
            aria-label={`${platformBranding.appName} admin home`}
          >
            <span className="adminShellLogoFrame">
              {cafeLogoSources ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="adminShellLogoAsset adminShellLogoAssetCustomLight"
                    src={cafeLogoSources.light}
                    alt=""
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="adminShellLogoAsset adminShellLogoAssetCustomDark"
                    src={cafeLogoSources.dark}
                    alt=""
                  />
                </>
              ) : (
                <>
                  <Image
                    className="adminShellLogoAsset adminShellLogoAssetLight"
                    src={platformBranding.logoDarkPath}
                    alt=""
                    fill
                    sizes="220px"
                    priority
                  />
                  <Image
                    className="adminShellLogoAsset adminShellLogoAssetDark"
                    src={platformBranding.logoLightPath}
                    alt=""
                    fill
                    sizes="220px"
                    priority
                  />
                </>
              )}
            </span>
          </Link>

          <nav className="adminShellNav">
            {visibleGroups.map((group) => (
              <section className="adminShellNavGroup" key={group.label}>
                <p>{group.label}</p>
                {group.items.map((item) => {
                  const active = isActivePath(pathname, item.href)

                  return (
                    <Link
                      key={item.href}
                      className="adminShellNavItem"
                      data-active={active ? 'true' : undefined}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </section>
            ))}
          </nav>
        </aside>
      ) : null}

      <div className="adminShellMain">
        {activeCafe ? <AdminLimitWarningBar usage={usage} /> : null}
        <header className="adminShellTopbar">
          <div className="adminShellCafeContext">
            <strong>{activeCafe?.name ?? platformBranding.adminAppName}</strong>
            <span>
              {activeCafe
                ? `${activeCafe.role} - ${activeCafe.status}`
                : 'Choose a cafe workspace'}
            </span>
          </div>
          <div className="adminShellTopbarActions">
            {hasLiveSync ? <AdminShellLiveStatus /> : <AdminShellIdleStatus />}
            <AdminProfileMenu
              auth={auth}
              cafe={activeCafe}
              canSwitchCafe={Boolean(auth?.canSwitchCafe)}
            />
          </div>
        </header>

        {hasSidebar ? (
          <nav className="adminShellMobileNav" aria-label="Admin sections">
            {visibleGroups.flatMap((group) =>
              group.items.map((item) => {
                const active = isActivePath(pathname, item.href)

                return (
                  <Link
                    key={item.href}
                    className="adminShellMobileNavItem"
                    data-active={active ? 'true' : undefined}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                )
              })
            )}
          </nav>
        ) : null}

        {children}
      </div>
    </div>
  )
}
