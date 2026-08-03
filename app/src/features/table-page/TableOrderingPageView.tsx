import Link from 'next/link'
import type { ComponentProps } from 'react'
import { EmptyStateCard } from '@/components/AppCards'
import { CafeColorSchemeProvider } from '@/components/CafeColorSchemeProvider'
import GuestCustomerFlow from '@/components/GuestCustomerFlow'
import GuestOrderHistory from '@/components/GuestOrderHistory'
import GuestPaymentTab from '@/components/GuestPaymentTab'
import GuestSessionAutoResume from '@/components/GuestSessionAutoResume'
import GuestSessionForm from '@/components/GuestSessionForm'
import GuestServiceRequestPanel from '@/components/GuestServiceRequestPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { CustomerBrandLogo } from '@/features/table-page/CustomerBrandLogo'
import type { getAdminAuthContext } from '@/lib/admin-auth'
import type { backend } from '@/lib/backend'
import { getReceiptDisplaySettings } from '@/lib/receipt-settings'

type TableOrderingData = Awaited<ReturnType<typeof backend.tableSessions.getOrderingPageData>>
type AdminAuthContext = NonNullable<Awaited<ReturnType<typeof getAdminAuthContext>>>

type TableOrderingPageViewProps = {
  activeOrdererName: string
  adminAuth: AdminAuthContext | null
  cafeSlug?: string
  canAccessOrdering: boolean
  isAdminPreview: boolean
  isCurrentGuestSession: boolean
  placed?: string
  receiptPayload: ComponentProps<typeof GuestPaymentTab>['receiptPayload']
  serviceRequestAction: ComponentProps<typeof GuestServiceRequestPanel>['action']
  sessionAction: ComponentProps<typeof GuestSessionForm>['action']
  placeOrderAction: ComponentProps<typeof GuestCustomerFlow>['action']
  tab?: string
  tableId: string
} & TableOrderingData

export function TableOrderingPageView({
  activeOrdererName,
  activeSession,
  adminAuth,
  cafeSlug,
  canAccessOrdering,
  categories,
  hasError,
  isAdminPreview,
  isCurrentGuestSession,
  items,
  orders,
  ordersErrorMessage,
  receiptSettings,
  accessibleSessionId,
  placed,
  placeOrderAction,
  receiptPayload,
  serviceRequestAction,
  sessionAction,
  tab,
  table,
  tableId
}: TableOrderingPageViewProps) {
  return (
    <main>
      <CafeColorSchemeProvider
        lightColorScheme={receiptSettings?.lightColorScheme}
        darkColorScheme={receiptSettings?.darkColorScheme}
      />
      <section className="hero heroShell">
        {!isAdminPreview ? (
          <GuestSessionAutoResume
            tableId={tableId}
            cafeSlug={cafeSlug}
            activeSessionId={activeSession?.id ?? null}
            canAccessOrdering={canAccessOrdering}
          />
        ) : null}

        <TableHero
          brandName={getReceiptDisplaySettings(receiptPayload ?? {}).name}
          hasError={hasError}
          logoDarkUrl={receiptPayload?.receiptSettings?.logoDarkUrl ?? null}
          logoLightUrl={receiptPayload?.receiptSettings?.logoLightUrl ?? null}
          logoUrl={receiptPayload?.receiptSettings?.logoUrl ?? null}
          table={table}
        />

        {!hasError && table && table.is_active && !canAccessOrdering ? (
          <StartTableOrderCard
            activeSession={activeSession}
            isCurrentGuestSession={isCurrentGuestSession}
            sessionAction={sessionAction}
          />
        ) : null}

        {!hasError && table && table.is_active && canAccessOrdering && (activeSession || isAdminPreview) ? (
          <div className="sectionStack compact">
            <GuestTableMeta
              activeSession={activeSession}
              cafeSlug={cafeSlug}
              isAdminPreview={isAdminPreview}
              tableId={tableId}
              tableLabel={table?.label ?? `Table ${tableId}`}
            />

            <GuestCustomerFlow
              tableId={tableId}
              cafeSlug={cafeSlug}
              categories={categories ?? []}
              items={items ?? []}
              initialPlaced={placed === '1'}
              initialTab={tab ?? null}
              action={placeOrderAction}
              guestName={
                isAdminPreview
                  ? adminAuth?.profile.display_name ?? adminAuth?.email ?? 'Admin preview'
                  : activeOrdererName || activeSession?.guest_name || 'Guest'
              }
              previewMode={isAdminPreview}
              menuIntro={null}
              serviceRequestWidget={
                <GuestServiceRequestPanel action={serviceRequestAction} previewMode={isAdminPreview} />
              }
              orderHistory={
                <GuestOrderHistory
                  accessibleSessionId={accessibleSessionId}
                  adminPreview={isAdminPreview}
                  errorMessage={ordersErrorMessage}
                  orders={orders}
                />
              }
              paymentTab={
                <GuestPaymentTab
                  accessibleSessionId={accessibleSessionId}
                  adminPreview={isAdminPreview}
                  receiptPayload={receiptPayload}
                />
              }
            />
          </div>
        ) : null}
      </section>
    </main>
  )
}

function TableHero({
  hasError,
  brandName,
  logoDarkUrl,
  logoLightUrl,
  logoUrl,
  table
}: Pick<TableOrderingData, 'hasError' | 'table'> & {
  brandName: string
  logoDarkUrl: string | null
  logoLightUrl: string | null
  logoUrl: string | null
}) {
  return (
    <div className="heroHeader compact">
      <CustomerBrandLogo
        brandName={brandName}
        logoDarkUrl={logoDarkUrl}
        logoLightUrl={logoLightUrl}
        logoUrl={logoUrl}
      />
      <div className="heroHeaderRow">
        <div className="sectionStack">
          {hasError ? (
            <p className="lead">We are having trouble loading this table right now. Please ask a staff member for help.</p>
          ) : !table ? (
            <p className="lead">This table is not available right now. Please check with the cafe team.</p>
          ) : !table.is_active ? (
            <p className="lead">This table is currently unavailable. Please ask the cafe team for assistance.</p>
          ) : (
            ''
          )}
        </div>
      </div>
    </div>
  )
}

function StartTableOrderCard({
  activeSession,
  isCurrentGuestSession,
  sessionAction
}: Pick<TableOrderingData, 'activeSession'> & {
  isCurrentGuestSession: boolean
  sessionAction: ComponentProps<typeof GuestSessionForm>['action']
}) {
  return (
    <SectionCard className="mx-auto max-w-[760px] bg-[radial-gradient(circle_at_top_right,rgb(var(--accent-rgb)/0.08),transparent_34%),var(--card-bg-strong)]">
      <p className="eyebrow">Welcome</p>
      <h2>Start your table order</h2>
      <p className="lead">
        {activeSession && !isCurrentGuestSession
          ? 'This table is already in session. Enter your details and the table PIN to join from this device.'
          : 'Share your details to open the menu for this table.'}
      </p>
      {activeSession ? (
        <div className="compactGrid">
          <EmptyStateCard
            eyebrow="Already active"
            title={activeSession.guest_name}
            description={
              isCurrentGuestSession
                ? 'Continue with this table by confirming your details below.'
                : 'Use your own name and phone, then enter the session PIN from staff or the person who started this table.'
            }
            tone="support"
            density="default"
          />
        </div>
      ) : null}
      <GuestSessionForm
        action={sessionAction}
        initialName={isCurrentGuestSession ? activeSession?.guest_name : ''}
        initialPhone={isCurrentGuestSession ? (activeSession?.guest_phone ?? '') : ''}
        requirePin={Boolean(activeSession && !isCurrentGuestSession)}
      />
    </SectionCard>
  )
}

function GuestTableMeta({
  activeSession,
  cafeSlug,
  isAdminPreview,
  tableId,
  tableLabel
}: Pick<TableOrderingData, 'activeSession'> & {
  cafeSlug?: string
  isAdminPreview: boolean
  tableId: string
  tableLabel: string
}) {
  const orderHistoryPath = cafeSlug
    ? `/c/${cafeSlug}/table/${tableId}?tab=orders`
    : `/table/${tableId}?tab=orders`

  return (
    <div className="metaPillRow guestDesktopTopMetaRow">
      <Badge variant="meta" className="font-bold">{tableLabel}</Badge>
      {activeSession ? (
        <Badge variant="meta">
          Session PIN &nbsp; <strong>{activeSession.session_pin}</strong>
        </Badge>
      ) : null}
      {isAdminPreview ? <Badge variant="meta">Admin preview</Badge> : null}
      <Button asChild variant="secondary" size="sm" className="guestDesktopTopHistoryButton">
        <Link href={orderHistoryPath}>View order history</Link>
      </Button>
    </div>
  )
}
