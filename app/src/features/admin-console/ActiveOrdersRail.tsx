import { useRef } from 'react'
import { OrderCard } from '@/components/AppCards'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import type { AdminOrder } from '@/lib/admin-data'
import { AdminOrderItemActions } from './AdminOrderControls'
import { formatOrderIdentity, formatTimestamp, toPrice } from './helpers'
import type { useAdminOrderMutations } from './useAdminOrderMutations'

type ActiveOrdersRailProps = {
  orders: AdminOrder[]
  orderMutations: ReturnType<typeof useAdminOrderMutations>
}

export function ActiveOrdersRail({
  orders,
  orderMutations
}: ActiveOrdersRailProps) {
  const carouselRef = useRef<HTMLDivElement | null>(null)

  function scroll(direction: 'previous' | 'next') {
    const carousel = carouselRef.current
    if (!carousel) return

    const firstItem = carousel.querySelector('.activeOrdersCarouselItem')
    const itemWidth =
      firstItem instanceof HTMLElement
        ? firstItem.getBoundingClientRect().width
        : 360

    carousel.scrollBy({
      left: direction === 'next' ? itemWidth + 14 : -(itemWidth + 14),
      behavior: 'smooth'
    })
  }

  return (
    <SectionCard>
      <div className="activeOrdersHeader">
        <div>
          <h2>Active orders</h2>
        </div>
        {orders.length > 0 ? (
          <div className="activeOrdersNav" aria-label="Active order navigation">
            <Button
              variant="secondary"
              size="icon"
              type="button"
              aria-label="Previous active orders"
              onClick={() => scroll('previous')}
            >
              &lsaquo;
            </Button>
            <Button
              variant="secondary"
              size="icon"
              type="button"
              aria-label="Next active orders"
              onClick={() => scroll('next')}
            >
              &rsaquo;
            </Button>
          </div>
        ) : null}
      </div>

      {orders.length === 0 ? (
        <p className="finePrint">
          <em>No active orders.</em>
        </p>
      ) : (
        <div className="activeOrdersCarousel" aria-label="Active orders" ref={carouselRef}>
          <div className="activeOrdersCarouselTrack">
            {orders.map((order) => (
              <div className="activeOrdersCarouselItem" key={order.id}>
                <OrderCard
                  title={order.table_id ? `Table ${order.table_id}` : 'Out check'}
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
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  )
}
