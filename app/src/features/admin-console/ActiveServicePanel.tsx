import type { RefObject } from 'react'
import { OrderCard, ServiceRequestCard } from '@/components/AppCards'
import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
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
    openTableMenuId: string | null
    openOutCheckMenuId: string | null
  }
  refs: {
    tableMenuRef: RefObject<HTMLDivElement | null>
    outCheckMenuRef: RefObject<HTMLDivElement | null>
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
    onOpenTableMenuChange: (updater: (current: string | null) => string | null) => void
    onOpenOutCheckMenuChange: (updater: (current: string | null) => string | null) => void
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
  refs,
  busy,
  actions,
  controls
}: ActiveServicePanelProps) {
  const { sessions, outChecks, ordersByTable, serviceRequestsByTable, tableLabelById } = data
  const { expandedTableId, expandedOutCheckId, openTableMenuId, openOutCheckMenuId } = ui
  const { tableMenuRef, outCheckMenuRef } = refs
  const { isClearingTable, isClosingOutCheck, pendingKotTableId, pendingReceiptOutCheckId } = busy
  const {
    onExpandedTableChange,
    onExpandedOutCheckChange,
    onOpenTableMenuChange,
    onOpenOutCheckMenuChange,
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
          <div className="serviceCardGrid">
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
                  style={{ display: 'flex', gap: '16px', flexDirection: 'column' }}
                  className="serviceCardSurface serviceCardSurfaceTable bg-[radial-gradient(circle_at_top_right,rgb(var(--accent-rgb)/0.08),transparent_32%),var(--card-bg-strong)]"
                >
                  <div className="serviceCardMenu" ref={openTableMenuId === session.table_id ? tableMenuRef : null}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="serviceCardMenuTrigger"
                      aria-label={`Open actions for ${tableLabel}`}
                      aria-haspopup="menu"
                      aria-expanded={openTableMenuId === session.table_id}
                      onClick={() =>
                        onOpenTableMenuChange((current) =>
                          current === session.table_id ? null : session.table_id
                        )
                      }
                    >
                      <span aria-hidden="true">...</span>
                    </Button>
                    {openTableMenuId === session.table_id ? (
                      <div className="serviceCardMenuPanel" role="menu">
                        <button
                          type="button"
                          className="serviceCardMenuItem"
                          role="menuitem"
                          disabled={isClearingTable}
                          onClick={() => onClearTableRequest(session.table_id, tableLabel, session, tableOrders)}
                        >
                          Clear table
                        </button>
                        <button
                          type="button"
                          className="serviceCardMenuItem"
                          role="menuitem"
                          disabled={pendingKotTableId === session.table_id}
                          onClick={() => onOpenKotDialog(session.table_id)}
                        >
                          Print KOT
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <span className="serviceCardBookmark">{tableLabel}</span>
                  <SummaryRow>
                    <b>{session.guest_name}</b>
                    <span>{orderCount} order{orderCount === 1 ? '' : 's'}</span>
                  </SummaryRow>
                  {session.guest_phone ? <p>{session.guest_phone}</p> : null}
                  <div className="metaPillRow">
                    <span className="metaPill">
                      <span>Session PIN</span>
                      <strong>{session.session_pin}</strong>
                    </span>
                    <span className="metaPill">Last active {formatTimestamp(session.last_active_at)}</span>
                  </div>
                  <button
                    type="button"
                    className="serviceCardAccordionTrigger"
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
                    <div className="stack pt-2">
                      <div className="stack">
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

                      <div className="stack">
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
                isMenuOpen={openOutCheckMenuId === outCheck.id}
                menuRef={openOutCheckMenuId === outCheck.id ? outCheckMenuRef : null}
                isClosingOutCheck={isClosingOutCheck}
                pendingReceiptOutCheckId={pendingReceiptOutCheckId}
                onOpenMenuChange={onOpenOutCheckMenuChange}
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
  isMenuOpen: boolean
  menuRef: RefObject<HTMLDivElement | null> | null
  isClosingOutCheck: boolean
  pendingReceiptOutCheckId: string | null
  onOpenMenuChange: (updater: (current: string | null) => string | null) => void
  onExpandedChange: (updater: (current: string | null) => string | null) => void
  onAddOrder: (outCheck: AdminOutCheck) => void
  onOpenReceipt: (outCheckId: string) => void
  onCloseRequest: (outCheckId: string) => void
  orderMutations: ReturnType<typeof useAdminOrderMutations>
}

function OutCheckCard({
  outCheck,
  isExpanded,
  isMenuOpen,
  menuRef,
  isClosingOutCheck,
  pendingReceiptOutCheckId,
  onOpenMenuChange,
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
      style={{ display: 'flex', gap: '16px', flexDirection: 'column' }}
      className="serviceCardSurface serviceCardSurfaceOutCheck bg-[radial-gradient(circle_at_top_right,rgb(var(--accent-rgb)/0.08),transparent_32%),var(--card-bg-strong)]"
    >
      <div className="serviceCardMenu" ref={menuRef}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="serviceCardMenuTrigger"
          aria-label={`Open actions for check ${outCheck.id.slice(0, 8)}`}
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          onClick={() => onOpenMenuChange((current) => (current === outCheck.id ? null : outCheck.id))}
        >
          <span aria-hidden="true">...</span>
        </Button>
        {isMenuOpen ? (
          <div className="serviceCardMenuPanel" role="menu">
            <button
              type="button"
              className="serviceCardMenuItem"
              role="menuitem"
              onClick={() => onAddOrder(outCheck)}
            >
              Add order
            </button>
            <button
              type="button"
              className="serviceCardMenuItem"
              role="menuitem"
              disabled={pendingReceiptOutCheckId !== null || isClosingOutCheck}
              onClick={() => onOpenReceipt(outCheck.id)}
            >
              Print receipt
            </button>
            <button
              type="button"
              className="serviceCardMenuItem"
              role="menuitem"
              disabled={isClosingOutCheck}
              onClick={() => onCloseRequest(outCheck.id)}
            >
              Close out check
            </button>
          </div>
        ) : null}
      </div>
      <span className="serviceCardBookmark">Check {outCheck.id.slice(0, 8)}</span>
      <SummaryRow>
        <b>{outCheck.customer_name}</b>
        <span>{outCheck.orders.length} order{outCheck.orders.length === 1 ? '' : 's'}</span>
      </SummaryRow>
      <p>{outCheck.customer_phone || 'No phone number'}</p>
      <div className="metaPillRow">
        <span className="metaPill">Opened {formatTimestamp(outCheck.created_at)}</span>
        <span className="metaPill">
          <span>Check total</span>
          <strong>{toPrice(outCheckTotal)}</strong>
        </span>
      </div>
      <button
        type="button"
        className="serviceCardAccordionTrigger"
        aria-expanded={isExpanded}
        onClick={() => onExpandedChange((current) => (current === outCheck.id ? null : outCheck.id))}
      >
        <span>Details</span>
        <span aria-hidden="true">{isExpanded ? '-' : '+'}</span>
      </button>
      {isExpanded ? (
        <div className="stack pt-2">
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
