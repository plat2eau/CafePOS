'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import AdminProfileMenu, { type AdminProfileMenuAuth } from '@/components/AdminProfileMenu'
import { platformBranding } from '@/lib/platform-branding'

const adminTabs = [
  {
    href: '/admin/orders',
    label: 'Orders'
  },
  {
    href: '/admin/tables',
    label: 'Sessions'
  },
  {
    href: '/admin/purchases',
    label: 'Purchases'
  },
  {
    href: '/admin/tabs',
    label: 'Tabs'
  },
  {
    href: '/admin/dashboard',
    label: 'Analytics'
  }
]

function isActiveTab(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

type AdminTopNavigatorProps = {
  auth: AdminProfileMenuAuth | null
  activeCafe: {
    id: string
    name: string
    planCode?: string | null
    planIsActive?: boolean | null
    planName?: string | null
    role: string
    slug: string
    status: string
  } | null
}

export default function AdminTopNavigator({ activeCafe, auth }: AdminTopNavigatorProps) {
  const pathname = usePathname()
  const router = useRouter()
  const isCafeSelectionPage = pathname === '/admin/cafe' || pathname.startsWith('/admin/cafe/')
  const shouldShowAdminTabs = Boolean(activeCafe && !isCafeSelectionPage)

  useEffect(() => {
    if (!shouldShowAdminTabs) {
      return
    }

    for (const tab of adminTabs) {
      router.prefetch(tab.href)
    }
  }, [router, shouldShowAdminTabs])

  if (pathname === '/admin/login' || pathname.startsWith('/admin/login/')) {
    return null
  }

  return (
    <header className="adminTopNavigator" aria-label="Admin navigation">
      <div className="adminTopNavigatorBrandRow">
        <Link
          className="adminTopNavigatorLogo"
          href={activeCafe ? '/admin/orders' : '/admin/cafe'}
          aria-label={`${platformBranding.appName} admin home`}
        >
          <span className="adminTopNavigatorLogoFrame">
            <Image
              className="adminTopNavigatorLogoAsset adminTopNavigatorLogoAssetLight"
              src={platformBranding.logoDarkPath}
              alt=""
              fill
              sizes="260px"
              priority
            />
            <Image
              className="adminTopNavigatorLogoAsset adminTopNavigatorLogoAssetDark"
              src={platformBranding.logoLightPath}
              alt=""
              fill
              sizes="260px"
              priority
            />
          </span>
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          {activeCafe ? (
            <div className="hidden min-w-0 flex-col items-end sm:flex">
              <strong className="max-w-56 truncate text-sm">{activeCafe.name}</strong>
              <span className="text-xs capitalize text-muted-foreground">
                {activeCafe.role} - {activeCafe.status}
              </span>
            </div>
          ) : null}
          <AdminProfileMenu
            auth={auth}
            cafe={activeCafe}
            canSwitchCafe={Boolean(auth?.canSwitchCafe)}
          />
        </div>
      </div>

      {shouldShowAdminTabs ? (
        <nav className="adminTopNavigatorTabs" aria-label="Admin sections">
          {adminTabs.map((tab) => {
            const active = isActiveTab(pathname, tab.href)

            return (
              <Link
                key={tab.href}
                className="adminTopNavigatorTab"
                data-active={active ? 'true' : undefined}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      ) : null}
    </header>
  )
}
