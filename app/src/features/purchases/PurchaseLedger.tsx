'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  ManagementActionBar,
  ManagementEmptyState,
  ManagementPagination,
  ManagementRowDeleteButton,
  ManagementRowEditButton,
  ManagementRowSelector,
  ManagementTable
} from '@/features/management-ui'
import type { AdminPagePagination, AdminPurchase } from '@/lib/admin-data'
import { formatDate, formatStatus, toPrice } from './helpers'
import type { RemovePurchaseTarget } from './types'

type PurchaseLedgerProps = {
  isLoadingPage: boolean
  pagination: AdminPagePagination
  purchases: AdminPurchase[]
  onCreatePurchase: () => void
  onEditPurchase: (purchase: AdminPurchase) => void
  onPageChange: (input: { page: number; pageSize: number }) => void
  onRemovePurchase: (target: RemovePurchaseTarget) => void
}

export function PurchaseLedger({
  isLoadingPage,
  onCreatePurchase,
  pagination,
  purchases,
  onEditPurchase,
  onPageChange,
  onRemovePurchase
}: PurchaseLedgerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(purchases[0]?.id ?? null)
  const selectedPurchase = purchases.find((purchase) => purchase.id === selectedId) ?? null

  useEffect(() => {
    if (purchases.length === 0) {
      setSelectedId(null)
      return
    }

    if (!purchases.some((purchase) => purchase.id === selectedId)) {
      setSelectedId(purchases[0].id)
    }
  }, [purchases, selectedId])

  function removePurchase(purchase: AdminPurchase) {
    onRemovePurchase({
      id: purchase.id,
      vendorName: purchase.vendor_name,
      totalCents: purchase.total_cents
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <ManagementActionBar
        actions={
          <>
            <Button type="button" onClick={onCreatePurchase}>
              Add purchase
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!selectedPurchase}
              onClick={() => selectedPurchase ? onEditPurchase(selectedPurchase) : undefined}
            >
              Edit
            </Button>
          </>
        }
      />

      <ManagementTable
        isLoadingRows={isLoadingPage}
        loadingRowCount={Math.min(pagination.pageSize, 10)}
        rows={purchases}
        getRowKey={(purchase) => purchase.id}
        selectedRowKey={selectedId}
        emptyState={
          <ManagementEmptyState
            title="No purchases"
            description="Add the first purchase to start tracking vendor spend."
          />
        }
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            hideable: false,
            render: (purchase) => (
              <ManagementRowSelector
                checked={selectedId === purchase.id}
                value={purchase.id}
                ariaLabel={`Select purchase from ${purchase.vendor_name}`}
                onSelect={() => setSelectedId(purchase.id)}
              />
            )
          },
          {
            key: 'vendor',
            header: 'Vendor',
            searchValue: (purchase) => `${purchase.vendor_name} ${purchase.invoice_number ?? ''}`,
            sortValue: (purchase) => purchase.vendor_name,
            render: (purchase) => (
              <div className="flex min-w-[180px] flex-col gap-1">
                <strong>{purchase.vendor_name}</strong>
                {purchase.invoice_number ? (
                  <span className="text-sm text-muted-foreground">Invoice {purchase.invoice_number}</span>
                ) : null}
              </div>
            )
          },
          {
            key: 'date',
            header: 'Date',
            searchValue: (purchase) => formatDate(purchase.purchase_date),
            sortValue: (purchase) => purchase.purchase_date,
            render: (purchase) => formatDate(purchase.purchase_date)
          },
          {
            key: 'status',
            header: 'Status',
            searchValue: (purchase) => formatStatus(purchase.payment_status),
            sortValue: (purchase) => purchase.payment_status,
            render: (purchase) => (
              <StatusBadge variant={purchase.payment_status === 'paid' ? 'default' : 'secondary'}>
                {formatStatus(purchase.payment_status)}
              </StatusBadge>
            )
          },
          {
            key: 'items',
            header: 'Items',
            sortValue: (purchase) => purchase.lines.length,
            render: (purchase) => purchase.lines.length
          },
          {
            key: 'total',
            header: 'Total',
            className: 'text-right',
            searchValue: (purchase) => toPrice(purchase.total_cents),
            sortValue: (purchase) => purchase.total_cents,
            render: (purchase) => <span className="font-semibold">{toPrice(purchase.total_cents)}</span>
          },
          {
            key: 'actions',
            header: '',
            className: 'w-[88px] text-right',
            hideable: false,
            render: (purchase) => (
              <div className="flex justify-end gap-2">
                <ManagementRowEditButton
                  label={`Edit purchase from ${purchase.vendor_name}`}
                  onClick={() => {
                    setSelectedId(purchase.id)
                    onEditPurchase(purchase)
                  }}
                />
                <ManagementRowDeleteButton
                  label={`Delete purchase from ${purchase.vendor_name}`}
                  onClick={() => {
                    setSelectedId(purchase.id)
                    removePurchase(purchase)
                  }}
                />
              </div>
            )
          }
        ]}
      />
      <ManagementPagination
        isLoading={isLoadingPage}
        pagination={pagination}
        onPageChange={onPageChange}
      />
    </div>
  )
}
