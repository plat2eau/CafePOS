'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import type { AdminTable } from '@cafepos/backend-contract'
import { Link } from 'lucide-react'
import { toast } from 'sonner'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import {
  ManagementActionBar,
  ManagementAvailabilitySwitch,
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementEmptyState,
  ManagementFormField,
  ManagementRowEditButton,
  ManagementRowSelector,
  ManagementTable,
  useSuccessToast
} from '@/features/management-ui'
import { DownloadTableQrButton } from './DownloadTableQrButton'
import { initialTableFormState, type TableFormState } from '@/features/table-management/types'

type TableAction = (
  previousState: TableFormState,
  formData: FormData
) => Promise<TableFormState>

type TableManagementViewProps = {
  createAction: TableAction
  tables: AdminTable[]
  updateAction: TableAction
  updateStatusAction: TableAction
}

type TableFormMode = 'create' | 'edit' | null

function StateMessage({ state }: { state: TableFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function TableEditorForm({
  action,
  mode,
  onCancel,
  table
}: {
  action: TableAction
  mode: Exclude<TableFormMode, null>
  onCancel: () => void
  table?: AdminTable
}) {
  const [state, formAction, isPending] = useActionState(action, initialTableFormState)

  useEffect(() => {
    if (!state.ok) return

    const timeoutId = window.setTimeout(onCancel, 0)

    return () => window.clearTimeout(timeoutId)
  }, [onCancel, state.ok])

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      {table ? <input type="hidden" name="tableId" value={table.id} /> : null}
      <ManagementFormField
        htmlFor="table-label"
        label="Display label"
        description="Name shown to staff and guests."
        error={state.fieldErrors?.label}
      >
        <Input
          id="table-label"
          name="label"
          defaultValue={table?.label ?? ''}
          placeholder="Table 1"
          required
        />
      </ManagementFormField>
      <ManagementFormField htmlFor="table-qr-code" label="QR code"
        description={mode === 'create' ? 'Leave blank to generate a stable code.' : 'Leave blank to use the original table link.'}
        error={state.fieldErrors?.qrCode}>
        <Input id="table-qr-code" name="qrCode" defaultValue={table?.qrCode ?? ''}
          placeholder="qr-table-1" maxLength={64} />
      </ManagementFormField>
      {table?.qrCode ? <Alert>Changing or clearing this code stops its current QR link from working. The original table link will continue to work.</Alert> : null}
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : mode === 'create' ? 'Create table' : 'Save table'}
        </Button>
      </ManagementDrawerFooter>
    </form>
  )
}

function TableAvailabilityToggle({
  table,
  updateStatusAction
}: {
  table: AdminTable
  updateStatusAction: TableAction
}) {
  const [statusState, statusFormAction, isStatusPending] = useActionState(
    updateStatusAction,
    initialTableFormState
  )
  const statusFormRef = useRef<HTMLFormElement>(null)
  const nextStatusRef = useRef<HTMLInputElement>(null)

  useSuccessToast(statusState)

  function submitStatus(isActive: boolean) {
    if (nextStatusRef.current) {
      nextStatusRef.current.value = String(isActive)
    }

    statusFormRef.current?.requestSubmit()
  }

  return (
    <div className="flex flex-col gap-1">
      <form action={statusFormAction} ref={statusFormRef}>
        <input type="hidden" name="tableId" value={table.id} />
        <input ref={nextStatusRef} type="hidden" name="isActive" value={String(table.isActive)} />
        <ManagementAvailabilitySwitch
          checked={table.isActive}
          isPending={isStatusPending}
          label={`${table.isActive ? 'Hide' : 'Show'} ${table.label}`}
          onCheckedChange={submitStatus}
        />
      </form>
      {!statusState.ok && statusState.message ? (
        <p className="m-0 text-sm text-destructive">{statusState.message}</p>
      ) : null}
    </div>
  )
}

function CopyTableLinkButton({ table }: { table: AdminTable }) {
  async function copyLink() {
    const href = `${window.location.origin}${table.qrPath}`

    try {
      await navigator.clipboard.writeText(href)
      toast.success(`${table.label} link copied.`)
    } catch {
      toast.error('Could not copy table link.')
    }
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 border border-[rgb(var(--accent-rgb)/0.22)] bg-[rgb(var(--accent-rgb)/0.08)] text-primary shadow-none transition-colors hover:border-[rgb(var(--accent-rgb)/0.35)] hover:bg-[rgb(var(--accent-rgb)/0.14)] hover:text-primary focus-visible:ring-[rgb(var(--accent-rgb)/0.24)]"
            aria-label={`Copy link for ${table.label}`}
            onClick={() => {
              void copyLink()
            }}
          >
            <Link className="size-4" aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Copy link</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export function TableManagementView({
  createAction,
  tables,
  updateAction,
  updateStatusAction
}: TableManagementViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(tables[0]?.id ?? null)
  const [formMode, setFormMode] = useState<TableFormMode>(null)
  const selectedTable = tables.find((table) => table.id === selectedId) ?? null
  const editorAction = formMode === 'edit' ? updateAction : createAction
  const drawerTitle = formMode === 'edit' ? 'Edit table' : 'Create table'

  return (
    <div className="flex flex-col gap-4">
      <ManagementActionBar
        actions={
          <>
            <Button type="button" onClick={() => setFormMode('create')}>
              Create
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!selectedTable}
              onClick={() => setFormMode('edit')}
            >
              Edit
            </Button>
          </>
        }
      />
      <ManagementDrawer
        open={Boolean(formMode)}
        onOpenChange={(open) => {
          if (!open) {
            setFormMode(null)
          }
        }}
        title={drawerTitle}
        description="Manage table labels and QR paths."
      >
        {formMode ? (
          <TableEditorForm
            key={`${formMode}-${selectedTable?.id ?? 'new'}`}
            action={editorAction}
            mode={formMode}
            table={formMode === 'edit' ? selectedTable ?? undefined : undefined}
            onCancel={() => setFormMode(null)}
          />
        ) : null}
      </ManagementDrawer>
      <ManagementTable
        rows={tables}
        getRowKey={(table) => table.id}
        selectedRowKey={selectedId}
        emptyState={
          <ManagementEmptyState
            title="No tables"
            description="Create the first table to generate a guest QR path."
          />
        }
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            hideable: false,
            render: (table) => (
              <ManagementRowSelector
                checked={selectedId === table.id}
                value={table.id}
                ariaLabel={`Select ${table.label}`}
                onSelect={() => setSelectedId(table.id)}
              />
            )
          },
          {
            key: 'table',
            header: 'Table',
            searchValue: (table) => `${table.label} ${table.id}`,
            sortValue: (table) => table.label,
            render: (table) => (
              <div className="flex min-w-[180px] flex-col gap-1">
                <strong>{table.label}</strong>
                <span className="text-sm text-muted-foreground">{table.id}</span>
              </div>
            )
          },
          {
            key: 'qr',
            header: 'QR path',
            searchValue: (table) => table.qrPath,
            sortValue: (table) => table.qrPath,
            render: (table) => <code className="text-sm">{table.qrPath}</code>
          },
          {
            key: 'status',
            header: 'Availability',
            searchValue: (table) => table.isActive ? 'active available visible' : 'inactive unavailable hidden',
            sortValue: (table) => table.isActive,
            render: (table) => (
              <TableAvailabilityToggle table={table} updateStatusAction={updateStatusAction} />
            )
          },
          {
            key: 'edit',
            header: '',
            className: 'w-[128px] text-right',
            hideable: false,
            render: (table) => (
              <div className="flex justify-end gap-2">
                <CopyTableLinkButton table={table} />
                <DownloadTableQrButton table={table} />
                <ManagementRowEditButton
                  label={`Edit ${table.label}`}
                  onClick={() => {
                    setSelectedId(table.id)
                    setFormMode('edit')
                  }}
                />
              </div>
            )
          }
        ]}
      />
    </div>
  )
}
