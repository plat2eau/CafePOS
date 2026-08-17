import { StatusBadge } from '@/components/ui/status-badge'
import { Switch } from '@/components/ui/switch'
import {
  ManagementEmptyState,
  ManagementTable
} from '@/features/management-ui'
import type { AdminPurchaseItem, AdminVendor } from '@/lib/admin-data'
import { formatDateTime } from './helpers'

type PurchaseItemsManagementTableProps = {
  pendingToggleKey: string | null
  purchaseItems: AdminPurchaseItem[]
  onTogglePurchaseItem: (purchaseItem: AdminPurchaseItem) => void
}

export function PurchaseItemsManagementTable({
  pendingToggleKey,
  purchaseItems,
  onTogglePurchaseItem
}: PurchaseItemsManagementTableProps) {
  return (
    <ManagementTable
      rows={purchaseItems}
      getRowKey={(purchaseItem) => purchaseItem.id}
      emptyState={(
        <ManagementEmptyState
          title="No purchasable items"
          description="Add purchasable items to reuse them when recording vendor bills."
        />
      )}
      columns={[
        {
          key: 'name',
          header: 'Item',
          searchValue: (purchaseItem) => purchaseItem.name,
          sortValue: (purchaseItem) => purchaseItem.name,
          render: (purchaseItem) => <strong>{purchaseItem.name}</strong>
        },
        {
          key: 'status',
          header: 'Status',
          searchValue: (purchaseItem) => (purchaseItem.is_active ? 'active' : 'inactive'),
          sortValue: (purchaseItem) => purchaseItem.is_active,
          render: (purchaseItem) => (
            <StatusBadge variant={purchaseItem.is_active ? 'default' : 'muted'}>
              {purchaseItem.is_active ? 'Active' : 'Inactive'}
            </StatusBadge>
          )
        },
        {
          key: 'created',
          header: 'Created',
          searchValue: (purchaseItem) => formatDateTime(purchaseItem.created_at),
          sortValue: (purchaseItem) => purchaseItem.created_at,
          render: (purchaseItem) => formatDateTime(purchaseItem.created_at)
        },
        {
          key: 'updated',
          header: 'Updated',
          searchValue: (purchaseItem) => formatDateTime(purchaseItem.updated_at),
          sortValue: (purchaseItem) => purchaseItem.updated_at,
          render: (purchaseItem) => formatDateTime(purchaseItem.updated_at)
        },
        {
          key: 'availability',
          header: 'Availability',
          className: 'w-[132px] text-right',
          hideable: false,
          render: (purchaseItem) => (
            <Switch
              checked={purchaseItem.is_active}
              disabled={pendingToggleKey === `item-${purchaseItem.id}`}
              aria-label={`${purchaseItem.is_active ? 'Deactivate' : 'Reactivate'} ${purchaseItem.name}`}
              onCheckedChange={() => onTogglePurchaseItem(purchaseItem)}
            />
          )
        }
      ]}
    />
  )
}

type VendorsManagementTableProps = {
  pendingToggleKey: string | null
  vendors: AdminVendor[]
  onToggleVendor: (vendor: AdminVendor) => void
}

export function VendorsManagementTable({
  pendingToggleKey,
  vendors,
  onToggleVendor
}: VendorsManagementTableProps) {
  return (
    <ManagementTable
      rows={vendors}
      getRowKey={(vendor) => vendor.id}
      emptyState={(
        <ManagementEmptyState
          title="No vendors"
          description="Add vendors before recording purchase bills against them."
        />
      )}
      columns={[
        {
          key: 'name',
          header: 'Vendor',
          searchValue: (vendor) => `${vendor.name} ${vendor.phone ?? ''}`,
          sortValue: (vendor) => vendor.name,
          render: (vendor) => (
            <div className="flex min-w-[180px] flex-col gap-1">
              <strong>{vendor.name}</strong>
              <span className="text-sm text-muted-foreground">{vendor.phone || 'No phone'}</span>
            </div>
          )
        },
        {
          key: 'address',
          header: 'Address',
          searchValue: (vendor) => vendor.address ?? '',
          sortValue: (vendor) => vendor.address ?? '',
          render: (vendor) => vendor.address || <span className="text-muted-foreground">No address</span>
        },
        {
          key: 'status',
          header: 'Status',
          searchValue: (vendor) => (vendor.is_active ? 'active' : 'inactive'),
          sortValue: (vendor) => vendor.is_active,
          render: (vendor) => (
            <StatusBadge variant={vendor.is_active ? 'default' : 'muted'}>
              {vendor.is_active ? 'Active' : 'Inactive'}
            </StatusBadge>
          )
        },
        {
          key: 'updated',
          header: 'Updated',
          searchValue: (vendor) => formatDateTime(vendor.updated_at),
          sortValue: (vendor) => vendor.updated_at,
          render: (vendor) => formatDateTime(vendor.updated_at)
        },
        {
          key: 'availability',
          header: 'Availability',
          className: 'w-[132px] text-right',
          hideable: false,
          render: (vendor) => (
            <Switch
              checked={vendor.is_active}
              disabled={pendingToggleKey === `vendor-${vendor.id}`}
              aria-label={`${vendor.is_active ? 'Deactivate' : 'Reactivate'} ${vendor.name}`}
              onCheckedChange={() => onToggleVendor(vendor)}
            />
          )
        }
      ]}
    />
  )
}
