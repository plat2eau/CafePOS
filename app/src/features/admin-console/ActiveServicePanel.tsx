import { OrderCard, ServiceRequestCard } from '@/components/AppCards'
import { ActionGroup } from '@/components/ui/action-group'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import type {
  AdminOrder,
  AdminOutCheck,
  AdminOverviewData
} from '@/lib/admin-data'
import { AdminOrderItemActions, AdminOrderStatusActions } from './AdminOrderControls'
import {
  formatOrderIdentity,
  formatTimestamp,
  isBillableOrder,
  toPrice
} from './helpers'
import type { useAdminOrderMutations } from './useAdminOrderMutations'

const serviceCardGridClassName = 'mt-[18px] grid grid-cols-1 items-start gap-4 min-[900px]:grid-cols-2'
const serviceCardSurfaceClassName = 'relative overflow-visible border-l-4 flex flex-col gap-4'
const serviceCardMenuClassName = 'absolute right-3.5 top-3.5 z-20'
const serviceCardMenuTriggerClassName =
  'size-[34px] bg-transparent text-[var(--text)] shadow-none hover:bg-transparent hover:text-[var(--accent)] [&_span]:translate-y-[-2px] [&_span]:text-xl [&_span]:font-extrabold [&_span]:leading-none'
const serviceCardBookmarkClassName =
  'inline-flex min-h-7 items-center justify-center gap-1.5 self-start rounded-full px-2.5 py-1.5 text-[0.72rem] font-extrabold uppercase leading-none tracking-[0.08em] text-[#111827]'
const serviceCardAccordionClassName =
  'flex w-full items-center justify-between gap-3 border-0 border-t border-border bg-transparent pt-3 text-left text-[0.95rem] font-extrabold text-[var(--text)] hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)] [&_span:last-child]:inline-flex [&_span:last-child]:min-w-[2ch] [&_span:last-child]:justify-end [&_span:last-child]:text-xl [&_span:last-child]:leading-none'

type ActiveServicePanelProps = {
  data: {
    sessions: AdminOverviewData['sessions']
    outChecks: AdminOutCheck[]
    ordersByTable: Map<string, AdminOrder[]>
    serviceRequestsByTable: Map<string, AdminOverviewData['serviceRequests']>
    tableLabelById: Map<string, string>
  }
  ui: {
    expandedTableId: string | null
    expandedOutCheckId: string | null
  }
  busy: {
    isClearingTable: boolean
    isClosingOutCheck: boolean
    pendingKotTableId: string | null
    pendingReceiptOutCheckId: string | null
  }
  actions: {
    onExpandedTableChange: (updater: (current: string | null) => string | null) => void
    onExpandedOutCheckChange: (updater: (current: string | null) => string | null) => void
    onClearTableRequest: (
      tableId: string,
      tableLabel: string,
      session: AdminOverviewData['sessions'][number],
      orders: AdminOrder[]
    ) => void
    onOpenKotDialog: (tableId: string) => void
    onAddOutCheckOrder: (outCheck: AdminOutCheck) => void
    onOpenOutCheckReceipt: (outCheckId: string) => void
    onCloseOutCheckRequest: (outCheckId: string) => void
  }
  controls: {
    orderMutations: ReturnType<typeof useAdminOrderMutations>
  }
}

export function ActiveServicePanel({
  data,
  ui,
  busy,
  actions,
  controls
}: ActiveServicePanelProps) {
  const { sessions, outChecks, ordersByTable, serviceRequestsByTable, tableLabelById } = data
  const { expandedTableId, expandedOutCheckId } = ui
  const { isClearingTable, isClosingOutCheck, pendingKotTableId, pendingReceiptOutCheckId } = busy
  const {
    onExpandedTableChange,
    onExpandedOutCheckChange,
    onClearTableRequest,
    onOpenKotDialog,
    onAddOutCheckOrder,
    onOpenOutCheckReceipt,
    onCloseOutCheckRequest
  } = actions
  const { orderMutations } = controls

  return (
    <div className="responsiveSplit">
      <SectionCard tone="support" style={{ flexGrow: 1 }}>
        <h2>Active service</h2>
        {sessions.length === 0 && outChecks.length === 0 ? (
          <p className="finePrint">
            <em>No active services.</em>
          </p>
        ) : (
          <div className={serviceCardGridClassName}>
            {sessions.map((session) => {
              const orderCount = ordersByTable.get(session.table_id)?.length ?? 0
              const tableOrders = ordersByTable.get(session.table_id) ?? []
              const tableServiceRequests = serviceRequestsByTable.get(session.table_id) ?? []
              const isExpanded = expandedTableId === session.table_id
              const tableLabel = tableLabelById.get(session.table_id) ?? `Table ${session.table_id}`

              return (
                <SectionCard
                  key={session.id}
                  tone="support"
                  className={`${serviceCardSurfaceClassName} border-l-[#2563eb] bg-[radial-gradient(circle_at_top_right,rgb(37_99_235/0.08),transparent_32%),var(--card-bg-strong)]`}
                >
                  <div className={serviceCardMenuClassName}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={serviceCardMenuTriggerClassName}
                          aria-label={`Open actions for ${tableLabel}`}
                        >
                          <span aria-hidden="true">...</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" aria-label={`Actions for ${tableLabel}`}>
                        <DropdownMenuItem
                          disabled={isClearingTable}
                          onSelect={() => onClearTableRequest(session.table_id, tableLabel, session, tableOrders)}
                        >
                          Clear table
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={pendingKotTableId === session.table_id}
                          onSelect={() => onOpenKotDialog(session.table_id)}
                        >
                          Print KOT
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <span className={`${serviceCardBookmarkClassName} bg-[#dbeafe]`}>{tableLabel}</span>
                  <SummaryRow>
                    <b>{session.guest_name}</b>
                    <span>{orderCount} order{orderCount === 1 ? '' : 's'}</span>
                  </SummaryRow>
                  {session.guest_phone ? <p>{session.guest_phone}</p> : null}
                  <div className="metaPillRow">
                    <Badge variant="meta">
                      <span>Session PIN</span>
                      <strong>{session.session_pin}</strong>
                    </Badge>
                    <Badge variant="meta">Last active {formatTimestamp(session.last_active_at)}</Badge>
                  </div>
                  <button
                    type="button"
                    className={serviceCardAccordionClassName}
                    aria-expanded={isExpanded}
                    onClick={() =>
                      onExpandedTableChange((current) =>
                        current === session.table_id ? null : session.table_id
                      )
                    }
                  >
                    <span>Details</span>
                    <span aria-hidden="true">{isExpanded ? '-' : '+'}</span>
                  </button>

                  {isExpanded ? (
                    <div className="contentStack pt-2">
                      <div className="contentStack">
                        <SummaryRow>
                          <strong>Open service requests</strong>
                          <span>{tableServiceRequests.length}</span>
                        </SummaryRow>
                        {tableServiceRequests.length === 0 ? (
                          <p className="finePrint">No open payment or assistance requests for this table.</p>
                        ) : (
                          tableServiceRequests.map((request) => (
                            <ServiceRequestCard
                              key={request.id}
                              title={request.request_type === 'payment' ? 'Payment requested' : 'Assistance requested'}
                              timestamp={formatTimestamp(request.created_at)}
                              guestName={request.guest_name}
                              note={request.note}
                            />
                          ))
                        )}
                      </div>

                      <div className="contentStack">
                        <SummaryRow>
                          <strong>Current orders</strong>
                          <span>{tableOrders.length}</span>
                        </SummaryRow>
                        {tableOrders.length === 0 ? (
                          <p className="finePrint">No orders for this table yet.</p>
                        ) : (
                          tableOrders.map((order) => (
                            <OrderCard
                              key={order.id}
                              title={`Order ${order.id.slice(0, 8)}`}
                              timestamp={formatTimestamp(order.created_at)}
                              summary={
                                <p>
                                  {formatOrderIdentity(order.ordered_by_name, order.ordered_by_phone)}{' - '}
                                  <StatusBadge>{order.status}</StatusBadge>
                                </p>
                              }
                              items={order.items.map((item, index) => ({
                                id: item.id ?? `${order.id}-${index}`,
                                name: item.item_name,
                                quantity: item.quantity,
                                total: toPrice(item.line_total_cents),
                                actions: (
                                  <AdminOrderItemActions
                                    order={order}
                                    item={item}
                                    orderMutations={orderMutations}
                                  />
                                )
                              }))}
                              note={order.note}
                              total={toPrice(order.total_cents)}
                              actions={<AdminOrderStatusActions order={order} orderMutations={orderMutations} />}
                            />
                          ))
                        )}
                      </div>

                      <ActionGroup layout="stack">
                        <p className="finePrint">This closes the active guest session and archives its orders.</p>
                      </ActionGroup>
                    </div>
                  ) : null}
                </SectionCard>
              )
            })}
            {outChecks.map((outCheck) => (
              <OutCheckCard
                key={outCheck.id}
                outCheck={outCheck}
                isExpanded={expandedOutCheckId === outCheck.id}
                isClosingOutCheck={isClosingOutCheck}
                pendingReceiptOutCheckId={pendingReceiptOutCheckId}
                onExpandedChange={onExpandedOutCheckChange}
                onAddOrder={onAddOutCheckOrder}
                onOpenReceipt={onOpenOutCheckReceipt}
                onCloseRequest={onCloseOutCheckRequest}
                orderMutations={orderMutations}
              />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

type OutCheckCardProps = {
  outCheck: AdminOutCheck
  isExpanded: boolean
  isClosingOutCheck: boolean
  pendingReceiptOutCheckId: string | null
  onExpandedChange: (updater: (current: string | null) => string | null) => void
  onAddOrder: (outCheck: AdminOutCheck) => void
  onOpenReceipt: (outCheckId: string) => void
  onCloseRequest: (outCheckId: string) => void
  orderMutations: ReturnType<typeof useAdminOrderMutations>
}

function OutCheckCard({
  outCheck,
  isExpanded,
  isClosingOutCheck,
  pendingReceiptOutCheckId,
  onExpandedChange,
  onAddOrder,
  onOpenReceipt,
  onCloseRequest,
  orderMutations
}: OutCheckCardProps) {
  const outCheckTotal = outCheck.orders
    .filter(isBillableOrder)
    .reduce((sum, order) => sum + order.total_cents, 0)

  return (
    <SectionCard
      tone="support"
      className={`${serviceCardSurfaceClassName} border-l-[#dc2626] bg-[radial-gradient(circle_at_top_right,rgb(220_38_38/0.08),transparent_32%),var(--card-bg-strong)]`}
    >
      <div className={serviceCardMenuClassName}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={serviceCardMenuTriggerClassName}
              aria-label={`Open actions for check ${outCheck.id.slice(0, 8)}`}
            >
              <span aria-hidden="true">...</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" aria-label={`Actions for check ${outCheck.id.slice(0, 8)}`}>
            <DropdownMenuItem onSelect={() => onAddOrder(outCheck)}>
              Add order
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pendingReceiptOutCheckId !== null || isClosingOutCheck}
              onSelect={() => onOpenReceipt(outCheck.id)}
            >
              Print receipt
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isClosingOutCheck} onSelect={() => onCloseRequest(outCheck.id)}>
              Close out check
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <span className={`${serviceCardBookmarkClassName} bg-[#fee2e2]`}>Check {outCheck.id.slice(0, 8)}</span>
      <SummaryRow>
        <b>{outCheck.customer_name}</b>
        <span>{outCheck.orders.length} order{outCheck.orders.length === 1 ? '' : 's'}</span>
      </SummaryRow>
      <p>{outCheck.customer_phone || 'No phone number'}</p>
      <div className="metaPillRow">
        <Badge variant="meta">Opened {formatTimestamp(outCheck.created_at)}</Badge>
        <Badge variant="meta">
          <span>Check total</span>
          <strong>{toPrice(outCheckTotal)}</strong>
        </Badge>
      </div>
      <button
        type="button"
        className={serviceCardAccordionClassName}
        aria-expanded={isExpanded}
        onClick={() => onExpandedChange((current) => (current === outCheck.id ? null : outCheck.id))}
      >
        <span>Details</span>
        <span aria-hidden="true">{isExpanded ? '-' : '+'}</span>
      </button>
      {isExpanded ? (
        <div className="contentStack pt-2">
          {outCheck.orders.map((order) => (
            <OrderCard
              key={order.id}
              title={`Order ${order.id.slice(0, 8)}`}
              timestamp={formatTimestamp(order.created_at)}
              summary={<StatusBadge>{order.status}</StatusBadge>}
              items={order.items.map((item) => ({
                id: item.id,
                name: item.item_name,
                quantity: item.quantity,
                total: toPrice(item.line_total_cents),
                actions: (
                  <AdminOrderItemActions
                    order={order}
                    item={item}
                    orderMutations={orderMutations}
                  />
                )
              }))}
              note={order.note}
              total={toPrice(order.total_cents)}
            />
          ))}
        </div>
      ) : null}
    </SectionCard>
  )
}
