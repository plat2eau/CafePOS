'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, type ReactNode } from 'react'
import AdminProfileMenu, { type AdminProfileMenuAuth } from '@/components/AdminProfileMenu'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'
import {
  adminShellNavGroups,
  canSeeAdminShellItem,
  type AdminShellRole
} from '@/features/admin-shell/navigation'

type AdminShellCafe = {
  name: string
  role: AdminShellRole
  status: string
}

type AdminShellProps = {
  activeCafe: AdminShellCafe | null
  auth: AdminProfileMenuAuth | null
  children: ReactNode
  hasLiveSync?: boolean
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function AdminShellIdleStatus() {
  return <span className="adminShellStatus" data-state="idle">Workspace ready</span>
}

function AdminShellLiveStatus() {
  const sync = useAdminLiveSync()

  if (sync.error) {
    return <span className="adminShellStatus" data-state="error">Sync issue</span>
  }

  if (sync.isLoading) {
    return <span className="adminShellStatus" data-state="loading">Syncing</span>
  }

  return <span className="adminShellStatus" data-state="online">Live</span>
}

export function AdminShell({ activeCafe, auth, children, hasLiveSync = false }: AdminShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const isLoginPage = pathname === '/admin/login' || pathname.startsWith('/admin/login/')
  const isCafeSelectionPage = pathname === '/admin/cafe' || pathname.startsWith('/admin/cafe/')
  const hasSidebar = Boolean(activeCafe && !isCafeSelectionPage)
  const visibleGroups = useMemo(
    () =>
      activeCafe
        ? adminShellNavGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) => canSeeAdminShellItem(activeCafe.role, item))
            }))
            .filter((group) => group.items.length > 0)
        : [],
    [activeCafe]
  )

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
      {hasSidebar ? (
        <aside className="adminShellSidebar" aria-label="Admin sections">
          <Link className="adminShellLogo" href="/admin/orders" aria-label="CafePOS admin home">
            <span className="adminShellLogoFrame">
              <Image
                className="adminShellLogoAsset adminShellLogoAssetLight"
                src="/cheekoo-dark.png"
                alt=""
                fill
                sizes="220px"
                priority
              />
              <Image
                className="adminShellLogoAsset adminShellLogoAssetDark"
                src="/cheekoo-light.png"
                alt=""
                fill
                sizes="220px"
                priority
              />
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
        <header className="adminShellTopbar">
          <div className="adminShellCafeContext">
            <strong>{activeCafe?.name ?? 'CafePOS Admin'}</strong>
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
              canSwitchCafe={Boolean(auth?.canSwitchCafe)}
              currentCafeName={activeCafe?.name ?? null}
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
