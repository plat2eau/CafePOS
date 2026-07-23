import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminPurchaseItem, AdminVendor } from '@/lib/admin-data'

type PurchaseAdminPanelsProps = {
  vendors: AdminVendor[]
  purchaseItems: AdminPurchaseItem[]
  pendingToggleKey: string | null
  onToggleVendor: (vendor: AdminVendor) => void
  onTogglePurchaseItem: (purchaseItem: AdminPurchaseItem) => void
}

export function PurchaseAdminPanels({
  vendors,
  purchaseItems,
  pendingToggleKey,
  onToggleVendor,
  onTogglePurchaseItem
}: PurchaseAdminPanelsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <VendorManagementPanel
        vendors={vendors}
        pendingToggleKey={pendingToggleKey}
        onToggleVendor={onToggleVendor}
      />
      <PurchaseItemCatalogPanel
        purchaseItems={purchaseItems}
        pendingToggleKey={pendingToggleKey}
        onTogglePurchaseItem={onTogglePurchaseItem}
      />
    </div>
  )
}

type VendorManagementPanelProps = {
  vendors: AdminVendor[]
  pendingToggleKey: string | null
  onToggleVendor: (vendor: AdminVendor) => void
}

function VendorManagementPanel({
  vendors,
  pendingToggleKey,
  onToggleVendor
}: VendorManagementPanelProps) {
  return (
    <SectionCard>
      <div className="mb-4">
        <p className="eyebrow">Vendors</p>
        <h2>Vendor management</h2>
      </div>
      <div className="space-y-2">
        {vendors.map((vendor) => (
          <SummaryRow key={vendor.id}>
            <span>
              {vendor.name}
              {vendor.phone ? ` - ${vendor.phone}` : ''}
            </span>
            <label className="adminSwitch">
              <input
                type="checkbox"
                role="switch"
                checked={vendor.is_active}
                disabled={pendingToggleKey === `vendor-${vendor.id}`}
                aria-label={`${vendor.is_active ? 'Deactivate' : 'Reactivate'} ${vendor.name}`}
                onChange={() => onToggleVendor(vendor)}
              />
              <span className="adminSwitchTrack" aria-hidden="true">
                <span className="adminSwitchThumb" />
              </span>
            </label>
          </SummaryRow>
        ))}
      </div>
    </SectionCard>
  )
}

type PurchaseItemCatalogPanelProps = {
  purchaseItems: AdminPurchaseItem[]
  pendingToggleKey: string | null
  onTogglePurchaseItem: (purchaseItem: AdminPurchaseItem) => void
}

function PurchaseItemCatalogPanel({
  purchaseItems,
  pendingToggleKey,
  onTogglePurchaseItem
}: PurchaseItemCatalogPanelProps) {
  return (
    <SectionCard>
      <div className="mb-4">
        <p className="eyebrow">Items</p>
        <h2>Purchase item catalog</h2>
      </div>
      <div className="space-y-2">
        {purchaseItems.map((purchaseItem) => (
          <SummaryRow key={purchaseItem.id}>
            <span>{purchaseItem.name}</span>
            <label className="adminSwitch">
              <input
                type="checkbox"
                role="switch"
                checked={purchaseItem.is_active}
                disabled={pendingToggleKey === `item-${purchaseItem.id}`}
                aria-label={`${purchaseItem.is_active ? 'Deactivate' : 'Reactivate'} ${purchaseItem.name}`}
                onChange={() => onTogglePurchaseItem(purchaseItem)}
              />
              <span className="adminSwitchTrack" aria-hidden="true">
                <span className="adminSwitchThumb" />
              </span>
            </label>
          </SummaryRow>
        ))}
      </div>
    </SectionCard>
  )
}
