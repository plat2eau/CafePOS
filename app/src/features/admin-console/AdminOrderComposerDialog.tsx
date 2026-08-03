import { Fragment } from 'react'
import SearchBar from '@/components/SearchBar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SummaryRow } from '@/components/ui/summary-row'
import { Textarea } from '@/components/ui/textarea'
import { AdminOrderTargetFields } from './AdminOrderTargetFields'
import { buildQuantityKey, isPortionEnabled, toPrice } from './helpers'
import type { useAdminOrderComposer } from './useAdminOrderComposer'

type AdminOrderComposerDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  composer: ReturnType<typeof useAdminOrderComposer>
}

export function AdminOrderComposerDialog({
  open,
  onOpenChange,
  composer
}: AdminOrderComposerDialogProps) {
  const {
    isSubmittingOrder,
    orderType,
    tables,
    sessions,
    outChecks,
    selectedOutCheckId,
    selectedOutCheck,
    selectedTableId,
    selectedTableLabel,
    selectedSessionGuestName,
    customerName,
    customerPhone,
    searchQuery,
    searchSummary,
    menuCategorySections,
    activeMenuCategoryId,
    filteredMenuItems,
    filteredMenuItemsByCategory,
    quantities,
    selectedItems,
    normalizedCustomItems,
    hasAnyOrderItems,
    customItemName,
    customItemPrice,
    note,
    totalCents,
    navigatorRef,
    menuResultsRef,
    onOrderTypeChange,
    onSelectedOutCheckChange,
    onSelectedTableChange,
    onCustomerNameChange,
    onCustomerPhoneChange,
    onSearchQueryChange,
    onJumpToMenuCategory,
    onAdjustQuantity,
    onCustomItemNameChange,
    onCustomItemPriceChange,
    onAddCustomItem,
    onAdjustCustomItemQuantity,
    onNoteChange,
    onCreateOrder
  } = {
    ...composer,
    onOrderTypeChange: composer.setOrderType,
    onSelectedOutCheckChange: composer.selectOutCheck,
    onSelectedTableChange: composer.setSelectedTableId,
    onCustomerNameChange: composer.setCustomerName,
    onCustomerPhoneChange: composer.setCustomerPhone,
    onSearchQueryChange: composer.setSearchQuery,
    onJumpToMenuCategory: composer.jumpToMenuCategory,
    onAdjustQuantity: composer.adjustQuantity,
    onCustomItemNameChange: composer.setCustomItemName,
    onCustomItemPriceChange: composer.setCustomItemPrice,
    onAddCustomItem: composer.addCustomItem,
    onAdjustCustomItemQuantity: composer.adjustCustomItemQuantity,
    onNoteChange: composer.setNote,
    onCreateOrder: () => void composer.createOrder(),
    navigatorRef: composer.navigatorInnerRef,
    menuResultsRef: composer.menuResultsRef,
    selectedTableLabel: composer.selectedTable?.label ?? 'Choose table',
    selectedSessionGuestName: composer.selectedSession?.guest_name ?? null
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmittingOrder) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent
        className="adminOrderDialog"
        aria-labelledby="admin-add-order-title"
        onEscapeKeyDown={(event) => {
          if (isSubmittingOrder) {
            event.preventDefault()
          }
        }}
        onInteractOutside={(event) => {
          if (isSubmittingOrder) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader>
          <p className="eyebrow">Admin Order</p>
          <DialogTitle id="admin-add-order-title">Add order</DialogTitle>
          <DialogDescription>
            Choose whether this is a table order or an out-check order, then build the order.
          </DialogDescription>
        </DialogHeader>

        <div className="adminOrderDialogLayout">
          <div className="sectionStack">
            <AdminOrderTargetFields
              orderType={orderType}
              composer={{
                tables,
                sessions,
                outChecks,
                selectedOutCheckId,
                selectedOutCheck,
                selectedTableId,
                customerName,
                customerPhone
              }}
              actions={{
                onOrderTypeChange,
                onSelectedOutCheckChange,
                onSelectedTableChange,
                onCustomerNameChange,
                onCustomerPhoneChange
              }}
            />

            <SearchBar
              value={searchQuery}
              onChange={onSearchQueryChange}
              label="Search items"
              placeholder="Search by item, description, or category"
              summary={searchSummary}
            >
              {menuCategorySections.length > 1 ? (
                <nav className="menuFloatingNavigator" aria-label="Menu sections">
                  <div className="menuFloatingNavigatorInner" ref={navigatorRef}>
                    {menuCategorySections.map((category) => (
                      <Button
                        key={category.id}
                        className="menuFloatingNavigatorPill"
                        size="sm"
                        variant={activeMenuCategoryId === category.id ? 'default' : 'secondary'}
                        type="button"
                        data-category-id={category.id}
                        onClick={() => onJumpToMenuCategory(category.id, category.anchorId)}
                      >
                        {category.name}
                      </Button>
                    ))}
                  </div>
                </nav>
              ) : null}
            </SearchBar>

            <div className="adminMenuSearchResults" ref={menuResultsRef}>
              {filteredMenuItems.length === 0 ? (
                <p className="finePrint">No menu items match that search.</p>
              ) : (
                menuCategorySections.map((category) => (
                  <section
                    className="adminMenuCategorySection"
                    key={category.id}
                    id={category.anchorId}
                    data-category-id={category.id}
                  >
                    <div className="menuCategoryHeader">
                      <p className="eyebrow">{category.name}</p>
                      <h2>{category.name}</h2>
                    </div>
                    <div className="adminMenuCategoryRows">
                      {(filteredMenuItemsByCategory.get(category.id) ?? []).map((item) => {
                        const portionEnabled = isPortionEnabled(item)

                        if (!portionEnabled) {
                          return (
                            <div className="adminMenuItemRow" key={item.id}>
                              <div className="adminMenuItemInfo">
                                <div className="adminMenuItemHeading">
                                  <strong>{item.name}</strong>
                                  <p className="finePrint">{toPrice(item.price_cents)}</p>
                                </div>
                              </div>
                              <QuantityStepper
                                className="adminMenuItemStepper"
                                value={quantities[buildQuantityKey(item.id)] ?? 0}
                                decrementLabel={`Remove one ${item.name}`}
                                incrementLabel={`Add one ${item.name}`}
                                onDecrement={() => onAdjustQuantity(item.id, -1)}
                                onIncrement={() => onAdjustQuantity(item.id, 1)}
                              />
                            </div>
                          )
                        }

                        return (
                          <Fragment key={item.id}>
                            <div className="adminMenuItemRow">
                              <div className="adminMenuItemInfo">
                                <div className="adminMenuItemHeading">
                                  <strong>{item.name} (Half)</strong>
                                  <p className="finePrint">{toPrice(item.half_price_cents ?? 0)}</p>
                                </div>
                              </div>
                              <QuantityStepper
                                className="adminMenuItemStepper"
                                value={quantities[buildQuantityKey(item.id, 'half')] ?? 0}
                                decrementLabel={`Remove half ${item.name}`}
                                incrementLabel={`Add half ${item.name}`}
                                onDecrement={() => onAdjustQuantity(item.id, -1, 'half')}
                                onIncrement={() => onAdjustQuantity(item.id, 1, 'half')}
                              />
                            </div>
                            <div className="adminMenuItemRow">
                              <div className="adminMenuItemInfo">
                                <div className="adminMenuItemHeading">
                                  <strong>{item.name} (Full)</strong>
                                  <p className="finePrint">{toPrice(item.full_price_cents ?? 0)}</p>
                                </div>
                              </div>
                              <QuantityStepper
                                className="adminMenuItemStepper"
                                value={quantities[buildQuantityKey(item.id, 'full')] ?? 0}
                                decrementLabel={`Remove full ${item.name}`}
                                incrementLabel={`Add full ${item.name}`}
                                onDecrement={() => onAdjustQuantity(item.id, -1, 'full')}
                                onIncrement={() => onAdjustQuantity(item.id, 1, 'full')}
                              />
                            </div>
                          </Fragment>
                        )
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>

          <div className="adminOrderSummaryCard">
            <div className="dialogSummary">
              <SummaryRow>
                <span>Order type</span>
                <strong>{orderType === 'table' ? 'Table order' : 'Out check'}</strong>
              </SummaryRow>
              {orderType === 'out' ? (
                <SummaryRow>
                  <span>Target</span>
                  <strong>{selectedOutCheck ? 'Existing out check' : 'New out check'}</strong>
                </SummaryRow>
              ) : null}
              <SummaryRow>
                <span>{orderType === 'table' ? 'Table' : 'Customer'}</span>
                <strong>
                  {orderType === 'table'
                    ? selectedTableLabel
                    : customerName.trim() || 'Enter name'}
                </strong>
              </SummaryRow>
              <SummaryRow>
                <span>{orderType === 'table' ? 'Session' : 'Phone'}</span>
                <strong>
                  {orderType === 'table'
                    ? selectedSessionGuestName ?? 'Guest session will be created'
                    : customerPhone.trim() || 'Not provided'}
                </strong>
              </SummaryRow>
            </div>

            <div className="adminOrderSummaryList">
              {!hasAnyOrderItems ? (
                <p className="finePrint">Select menu items or add a custom item to build the order.</p>
              ) : null}

              {selectedItems.map((item) => (
                <div className="adminOrderSummaryItem" key={item.key}>
                  <div className="contentStack">
                    <SummaryRow>
                      <strong>{item.name}</strong>
                      <span>{toPrice(item.unitPriceCents * item.quantity)}</span>
                    </SummaryRow>
                    <p className="finePrint">{toPrice(item.unitPriceCents)} each</p>
                  </div>
                  <QuantityStepper
                    value={item.quantity}
                    decrementLabel={`Reduce ${item.name}`}
                    incrementLabel={`Increase ${item.name}`}
                    onDecrement={() => onAdjustQuantity(item.itemId, -1, item.portion)}
                    onIncrement={() => onAdjustQuantity(item.itemId, 1, item.portion)}
                  />
                </div>
              ))}

              {normalizedCustomItems.map((item) => (
                <div className="adminOrderSummaryItem" key={item.id}>
                  <div className="contentStack">
                    <SummaryRow>
                      <strong>{item.name}</strong>
                      <span>{toPrice(item.unitPriceCents * item.quantity)}</span>
                    </SummaryRow>
                    <p className="finePrint">{toPrice(item.unitPriceCents)} each</p>
                  </div>
                  <QuantityStepper
                    value={item.quantity}
                    decrementLabel={`Reduce ${item.name}`}
                    incrementLabel={`Increase ${item.name}`}
                    onDecrement={() => onAdjustCustomItemQuantity(item.id, -1)}
                    onIncrement={() => onAdjustCustomItemQuantity(item.id, 1)}
                  />
                </div>
              ))}
            </div>

            <FormField>
              <FormLabel htmlFor="admin-order-custom-item-name">Custom item</FormLabel>
              <div className="adminCustomItemRow">
                <Input
                  id="admin-order-custom-item-name"
                  name="admin-order-custom-item-name"
                  type="text"
                  placeholder="Item name"
                  value={customItemName}
                  onChange={(event) => onCustomItemNameChange(event.target.value)}
                />
                <Input
                  id="admin-order-custom-item-price"
                  name="admin-order-custom-item-price"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="Price"
                  value={customItemPrice}
                  onChange={(event) => onCustomItemPriceChange(event.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="adminCustomItemAdd"
                  disabled={isSubmittingOrder}
                  onClick={onAddCustomItem}
                >
                  Add
                </Button>
              </div>
              <p className="finePrint">Adds a one-off line item to this order (not saved to the menu).</p>
            </FormField>

            <FormField>
              <FormLabel htmlFor="admin-order-note">Note</FormLabel>
              <Textarea
                id="admin-order-note"
                name="admin-order-note"
                rows={3}
                placeholder="Optional order note"
                value={note}
                onChange={(event) => onNoteChange(event.target.value)}
              />
            </FormField>

            <SummaryRow variant="total">
              <span>Total</span>
              <strong>{toPrice(totalCents)}</strong>
            </SummaryRow>

            <DialogFooter>
              <LoadingButton
                size="form"
                type="button"
                loading={isSubmittingOrder}
                loadingLabel="Creating order..."
                disabled={
                  isSubmittingOrder ||
                  !hasAnyOrderItems ||
                  (orderType === 'table' ? !selectedTableId : !customerName.trim())
                }
                onClick={onCreateOrder}
              >
                {orderType === 'out' && selectedOutCheckId ? 'Add order to check' : 'Create order'}
              </LoadingButton>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
