import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SectionCard } from '@/components/ui/section-card'
import { MoreHorizontal, ReceiptText, Armchair } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AdminOrder, AdminOutCheck, AdminOverviewData, AdminTableOption } from '@/lib/admin-data'
import { formatTimestamp, toPrice } from './helpers'

type TablesOperationsViewProps = {
  busy: {
    isClearingTable: boolean
    isClosingOutCheck: boolean
    pendingKotTableId: string | null
    pendingReceiptOutCheckId: string | null
  }
  data: {
    ordersByTable: Map<string, AdminOrder[]>
    outChecks: AdminOutCheck[]
    serviceRequestsByTable: Map<string, AdminOverviewData['serviceRequests']>
    sessions: AdminOverviewData['sessions']
    tables: AdminTableOption[]
  }
  actions: {
    onAddOrder: () => void
    onAddTableOrder: (tableId: string) => void
    onAddOutCheckOrder: (outCheck: AdminOutCheck) => void
    onCopyTableLink: (tableId: string, tableLabel: string) => void | Promise<void>
    onCloseOutCheckRequest: (outCheckId: string) => void
    onCloseTableRequest: (
      tableId: string,
      tableLabel: string,
      session: AdminOverviewData['sessions'][number],
      orders: AdminOrder[]
    ) => void
    onOpenKotDialog: (tableId: string) => void
    onOpenOutCheckKotDialog: (outCheck: AdminOutCheck) => void
    onOpenOutCheckReceipt: (outCheck: AdminOutCheck) => void
    onOpenTableReceipt: (
      tableId: string,
      tableLabel: string,
      session: AdminOverviewData['sessions'][number],
      orders: AdminOrder[]
    ) => void
  }
}

function SessionTypeBadge({
  icon,
  label,
  muted = false
}: {
  icon: ReactNode
  label: string
  muted?: boolean
}) {
  return (
    <span
      className={
        muted
          ? 'inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 py-1 text-xs font-bold text-muted-foreground'
          : 'inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent)]'
      }
    >
      {icon}
      {label}
    </span>
  )
}

function getPendingOrderCount(orders: AdminOrder[]) {
  return orders.filter((order) => order.status === 'placed' || order.status === 'preparing').length
}

function getBillableTotalCents(orders: AdminOrder[]) {
  return orders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total_cents, 0)
}

function toCompactPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(priceCents / 100)
}

function SessionMetricsPanel({
  pendingOrders,
  pendingRequests,
  totalCents
}: {
  pendingOrders: number
  pendingRequests: number
  totalCents: number
}) {
  return (
    <div className="flex min-h-0 items-stretch overflow-hidden rounded-lg bg-[var(--panel-strong)] text-center">
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1.5">
        <strong className="block text-sm leading-5">{pendingOrders}</strong>
        <span className="block truncate text-[0.68rem] font-semibold uppercase text-muted-foreground">Orders</span>
      </div>
      <span aria-hidden="true" className="w-px shrink-0 bg-border" />
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1.5">
        <strong className="block text-sm leading-5">{pendingRequests}</strong>
        <span className="block truncate text-[0.68rem] font-semibold uppercase text-muted-foreground">Req</span>
      </div>
      <span aria-hidden="true" className="w-px shrink-0 bg-border" />
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1.5">
        <strong className="block truncate text-sm leading-5">{toCompactPrice(totalCents)}</strong>
        <span className="block truncate text-[0.68rem] font-semibold uppercase text-muted-foreground">Total</span>
      </div>
    </div>
  )
}

function OutCheckCard({
  actions,
  busy,
  onAddOutCheckOrder,
  outCheck
}: {
  actions: TablesOperationsViewProps['actions']
  busy: TablesOperationsViewProps['busy']
  onAddOutCheckOrder: (outCheck: AdminOutCheck) => void
  outCheck: AdminOutCheck
}) {
  const pendingOrders = getPendingOrderCount(outCheck.orders)
  const totalCents = getBillableTotalCents(outCheck.orders)

  return (
    <SessionCardShell
      badge={(
        <SessionTypeBadge
          icon={<ReceiptText aria-hidden="true" className="size-3.5" strokeWidth={2.25} />}
          label="Out check"
        />
      )}
      title={`#${outCheck.id.slice(0, 8)}`}
      subtitle={outCheck.customer_name}
      live
      menu={(
        <SessionCardMenu
          label={`Open actions for check ${outCheck.id.slice(0, 8)}`}
          items={[
            {
              label: 'Print receipt',
              disabled: busy.pendingReceiptOutCheckId !== null || busy.isClosingOutCheck,
              onSelect: () => actions.onOpenOutCheckReceipt(outCheck)
            },
            {
              label: 'Print KOT',
              onSelect: () => actions.onOpenOutCheckKotDialog(outCheck)
            },
            {
              label: 'Close',
              disabled: busy.isClosingOutCheck,
              variant: 'destructive',
              onSelect: () => actions.onCloseOutCheckRequest(outCheck.id)
            }
          ]}
        />
      )}
      detail={(
        <SessionMetricsPanel
          pendingOrders={pendingOrders}
          pendingRequests={0}
          totalCents={totalCents}
        />
      )}
      footerLeft={(
        <div>
          <p className="finePrint">Opened</p>
          <span className="text-xs font-semibold text-muted-foreground">{formatTimestamp(outCheck.created_at)}</span>
        </div>
      )}
      footerAction={(
        <Button type="button" variant="secondary" onClick={() => onAddOutCheckOrder(outCheck)}>
          Add order
        </Button>
      )}
    />
  )
}

type SessionCardMenuItem = {
  disabled?: boolean
  label: string
  variant?: 'default' | 'destructive'
  onSelect: () => void
}

function SessionCardMenu({
  items,
  label
}: {
  items: SessionCardMenuItem[]
  label: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 rounded-full border border-[rgb(var(--accent-rgb)/0.26)] bg-[var(--card-bg-strong)] text-[var(--accent)] shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-[background-color,border-color,color,box-shadow] hover:border-[rgb(var(--accent-rgb)/0.46)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:border-[rgb(var(--accent-rgb)/0.5)] data-[state=open]:bg-[var(--accent-soft)]"
          aria-label={label}
        >
          <MoreHorizontal aria-hidden="true" className="size-4" strokeWidth={2.25} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="border border-border bg-[var(--panel-strong)] shadow-[0_18px_42px_rgb(var(--shadow-rgb)/0.18)]"
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            disabled={item.disabled}
            variant={item.variant}
            onSelect={item.onSelect}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SessionCardShell({
  badge,
  detail,
  empty = false,
  footerAction,
  footerLeft,
  live = false,
  menu,
  muted = false,
  subtitle,
  title
}: {
  badge: ReactNode
  detail?: ReactNode
  empty?: boolean
  footerAction: ReactNode
  footerLeft?: ReactNode
  live?: boolean
  menu?: ReactNode
  muted?: boolean
  subtitle?: string
  title: string
}) {
  const cardClassName = live
    ? 'adminLiveOrderCard is-live border-[rgb(var(--accent-rgb)/0.42)] bg-[linear-gradient(135deg,rgb(var(--accent-rgb)/0.08),transparent_58%),var(--card-bg)] ring-1 ring-inset ring-[rgb(var(--accent-rgb)/0.16)]'
    : empty
      ? 'border-dashed border-[var(--muted)] bg-[var(--card-bg)]'
      : 'border-border bg-[var(--card-bg)]'

  return (
    <article className={`flex min-h-[300px] w-[300px] max-w-[calc(100vw-64px)] shrink-0 snap-start flex-col justify-between gap-3 overflow-hidden rounded-2xl border p-3 shadow-none ${cardClassName}`}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          {badge}
          <h3 className={
            muted
              ? 'm-0 mt-2 truncate text-lg font-extrabold leading-6 text-muted-foreground'
              : 'm-0 mt-2 truncate text-lg font-extrabold leading-6'
          }>
            {title}
          </h3>
        </div>
        {menu}
      </div>
      {subtitle ? (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{subtitle}</p>
        </div>
      ) : null}
      {detail ? (
        <div className="overflow-hidden rounded-xl border border-border bg-[var(--card-bg-strong)] p-1.5">
          {detail}
        </div>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-2">
        {footerLeft ?? <span />}
        {footerAction}
      </div>
    </article>
  )
}

function TableSessionCard({
  actions,
  busy,
  orders,
  serviceRequests,
  session,
  table
}: {
  actions: TablesOperationsViewProps['actions']
  busy: TablesOperationsViewProps['busy']
  orders: AdminOrder[]
  serviceRequests: AdminOverviewData['serviceRequests']
  session: AdminOverviewData['sessions'][number] | undefined
  table: AdminTableOption
}) {
  const pendingOrders = getPendingOrderCount(orders)
  const totalCents = getBillableTotalCents(orders)

  if (!session) {
    return (
      <SessionCardShell
        badge={(
          <SessionTypeBadge
            icon={<Armchair aria-hidden="true" className="size-3.5" strokeWidth={2.25} />}
            label="Table"
            muted
          />
        )}
        title={table.label}
        empty
        muted
        menu={(
          <SessionCardMenu
            label={`Open actions for ${table.label}`}
            items={[
              {
                label: 'Copy link',
                onSelect: () => {
                  void actions.onCopyTableLink(table.id, table.label)
                }
              }
            ]}
          />
        )}
        footerAction={(
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full rounded-full font-semibold"
            onClick={() => actions.onAddTableOrder(table.id)}
          >
            Add order
          </Button>
        )}
      />
    )
  }

  return (
    <SessionCardShell
      badge={(
        <div className="flex flex-wrap items-center gap-1.5">
          <SessionTypeBadge
            icon={<Armchair aria-hidden="true" className="size-3.5" strokeWidth={2.25} />}
            label="Table"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--accent-rgb)/0.24)] bg-[var(--card-bg-strong)] px-2.5 py-1 text-xs font-bold text-foreground">
            PIN {session.session_pin}
          </span>
        </div>
      )}
      title={table.label}
      subtitle={`${session.guest_name} - ${session.guest_phone || 'No phone'}`}
      live
      menu={(
        <SessionCardMenu
          label={`Open actions for ${table.label}`}
          items={[
            {
              label: 'Copy link',
              onSelect: () => {
                void actions.onCopyTableLink(table.id, table.label)
              }
            },
            {
              label: 'Print receipt',
              disabled: busy.isClearingTable,
              onSelect: () => actions.onOpenTableReceipt(table.id, table.label, session, orders)
            },
            {
              label: 'Print KOT',
              disabled: busy.pendingKotTableId === table.id,
              onSelect: () => actions.onOpenKotDialog(table.id)
            },
            {
              label: 'Close',
              disabled: busy.isClearingTable,
              variant: 'destructive',
              onSelect: () => actions.onCloseTableRequest(table.id, table.label, session, orders)
            }
          ]}
        />
      )}
      detail={(
        <SessionMetricsPanel
          pendingOrders={pendingOrders}
          pendingRequests={serviceRequests.length}
          totalCents={totalCents}
        />
      )}
      footerLeft={(
        <div>
          <p className="finePrint">Last active</p>
          <span className="text-xs font-semibold text-muted-foreground">{formatTimestamp(session.last_active_at)}</span>
        </div>
      )}
      footerAction={(
        <Button type="button" variant="secondary" onClick={() => actions.onAddTableOrder(table.id)}>
          Add order
        </Button>
      )}
    />
  )
}

export function TablesOperationsView({
  actions,
  busy,
  data
}: TablesOperationsViewProps) {
  const sessionByTableId = new Map(data.sessions.map((session) => [session.table_id, session]))

  return (
    <div className="sectionStack">
      <div className="adminConsoleHeader">
        <div className="heroHeader compact">
          <p className="eyebrow">Daily operations</p>
          <h1>Sessions</h1>
          <p className="lead">See table sessions and open out checks from one live operations board.</p>
        </div>
        <Button type="button" onClick={actions.onAddOrder}>Add order</Button>
      </div>

      <SectionCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Live sessions</p>
            <h2>Tables</h2>
          </div>
          <Badge variant="secondary">{data.tables.length}</Badge>
        </div>
        <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {data.tables.map((table) => {
            const session = sessionByTableId.get(table.id)
            const orders = data.ordersByTable.get(table.id) ?? []
            const serviceRequests = data.serviceRequestsByTable.get(table.id) ?? []

            return (
              <TableSessionCard
                key={table.id}
                actions={actions}
                busy={busy}
                orders={orders}
                serviceRequests={serviceRequests}
                session={session}
                table={table}
              />
            )
          })}
        </div>
      </SectionCard>

      <SectionCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Out orders</p>
            <h2>Out checks</h2>
          </div>
          <Badge variant="secondary">{data.outChecks.length}</Badge>
        </div>
        {data.outChecks.length === 0 ? (
          <p className="finePrint">No open out checks.</p>
        ) : (
          <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {data.outChecks.map((outCheck) => (
              <OutCheckCard
                key={outCheck.id}
                actions={actions}
                busy={busy}
                outCheck={outCheck}
                onAddOutCheckOrder={actions.onAddOutCheckOrder}
              />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}
