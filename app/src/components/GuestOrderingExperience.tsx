'use client'

import { GuestCartSheet } from '@/features/guest-ordering/GuestCartSheet'
import { GuestFloatingOrderBar } from '@/features/guest-ordering/GuestFloatingOrderBar'
import { GuestItemDetailSheet } from '@/features/guest-ordering/GuestItemDetailSheet'
import { GuestMenuSearch } from '@/features/guest-ordering/GuestMenuSearch'
import { GuestMenuSections } from '@/features/guest-ordering/GuestMenuSections'
import { GuestNavigatorSheet } from '@/features/guest-ordering/GuestNavigatorSheet'
import { GuestSuccessCard } from '@/features/guest-ordering/GuestSuccessCard'
import type { GuestOrderingExperienceProps } from '@/features/guest-ordering/types'
import { useGuestOrdering } from '@/features/guest-ordering/useGuestOrdering'

export default function GuestOrderingExperience(props: GuestOrderingExperienceProps) {
  const {
    guestName,
    previewMode = false
  } = props
  const ordering = useGuestOrdering(props)

  return (
    <form
      id={ordering.orderFormId}
      action={ordering.formAction}
      className="sectionStack"
      onSubmit={ordering.handleOrderSubmit}
    >
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          ordering.selectedItems.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
            portion: item.portion ?? undefined
          }))
        )}
      />
      <input type="hidden" name="note" value={ordering.note} />
      <button
        ref={ordering.orderSubmitButtonRef}
        type="submit"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      >
        Submit order
      </button>

      <div className="orderLayout" style={ordering.orderLayoutStyle}>
        <div className="sectionStack">
          {ordering.showSuccessCard ? (
            <GuestSuccessCard
              guestName={guestName}
              onDismiss={() => ordering.setShowSuccessCard(false)}
            />
          ) : null}

          <GuestMenuSearch
            searchBarWrapRef={ordering.searchBarWrapRef}
            searchQuery={ordering.searchQuery}
            dietFilter={ordering.dietFilter}
            onSearchChange={ordering.setSearchQuery}
            onDietFilterChange={ordering.setDietFilter}
          />

          <GuestMenuSections
            categorySections={ordering.categorySections}
            itemsByCategory={ordering.itemsByCategory}
            quantities={ordering.quantities}
            previewMode={previewMode}
            onAdjustQuantity={ordering.adjustQuantity}
            onAdjustPortionQuantity={ordering.adjustPortionQuantity}
            onOpenItemDetail={ordering.openItemDetail}
          />
        </div>

        <GuestFloatingOrderBar
          selectedItemCount={ordering.selectedItems.length}
          previewMode={previewMode}
          floatingOrderBarRef={ordering.floatingOrderBarRef}
          onOpenOrderSheet={() => ordering.setIsOrderSheetOpen(true)}
        />

        <GuestCartSheet
          open={ordering.isOrderSheetOpen}
          selectedItems={ordering.selectedItems}
          totalCents={ordering.totalCents}
          note={ordering.note}
          state={ordering.state}
          previewMode={previewMode}
          isSubmitting={ordering.isOrderSubmitting}
          onOpenChange={ordering.setIsOrderSheetOpen}
          onNoteChange={ordering.setNote}
          onAdjustQuantity={ordering.adjustQuantity}
          onAdjustPortionQuantity={ordering.adjustPortionQuantity}
          onPlaceOrder={ordering.submitOrder}
        />

        <GuestNavigatorSheet
          open={ordering.isNavigatorOpen}
          activeCategoryId={ordering.activeCategoryId}
          categorySections={ordering.categorySections}
          onOpenChange={ordering.setIsNavigatorOpen}
          onJumpToCategory={ordering.jumpToCategory}
        />

        <GuestItemDetailSheet
          open={Boolean(ordering.itemDetail)}
          detail={ordering.itemDetail}
          previewMode={previewMode}
          onOpenChange={(open) => {
            if (!open) ordering.setItemDetailSelection(null)
          }}
          onAddQuantity={(delta) => {
            const detail = ordering.itemDetail
            if (!detail) return

            if (detail.portion) {
              ordering.adjustPortionQuantity(detail.item.id, detail.portion, delta)
            } else {
              ordering.adjustQuantity(detail.item.id, delta)
            }
          }}
        />
      </div>
    </form>
  )
}
