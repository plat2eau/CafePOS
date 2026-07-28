'use client'

import { useActionState, useRef } from 'react'
import type { AdminTable } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ManagementDestructiveDialog,
  ManagementEmptyState,
  ManagementTable,
  useSuccessToast
} from '@/features/management-ui'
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

function StateMessage({ state }: { state: TableFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function CreateTableForm({ action }: { action: TableAction }) {
  const [state, formAction, isPending] = useActionState(action, initialTableFormState)

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
      <Input name="id" placeholder="table-1" aria-label="Table ID" required />
      <Input name="label" placeholder="Table 1" aria-label="Display label" required />
      <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
        {isPending ? 'Creating...' : 'Create'}
      </Button>
      <div className="sm:col-span-3">
        <StateMessage state={state} />
      </div>
    </form>
  )
}

function TableRowForm({
  table,
  updateAction,
  updateStatusAction
}: {
  table: AdminTable
  updateAction: TableAction
  updateStatusAction: TableAction
}) {
  const [state, formAction, isPending] = useActionState(updateAction, initialTableFormState)
  const [statusState, statusFormAction, isStatusPending] = useActionState(
    updateStatusAction,
    initialTableFormState
  )
  const statusFormRef = useRef<HTMLFormElement>(null)

  return (
    <div className="flex min-w-[560px] flex-col gap-3 py-1">
      <form action={formAction} className="grid gap-2 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
        <input type="hidden" name="tableId" value={table.id} />
        <Input name="id" defaultValue={table.id} aria-label={`${table.label} ID`} readOnly />
        <Input name="label" defaultValue={table.label} aria-label={`${table.label} label`} required />
        <Button type="submit" variant="secondary" disabled={isPending}>
          {isPending ? 'Saving...' : 'Save'}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1" />
        <form action={statusFormAction} ref={statusFormRef}>
          <input type="hidden" name="tableId" value={table.id} />
          <input type="hidden" name="isActive" value={String(!table.isActive)} />
          {table.isActive ? (
            <ManagementDestructiveDialog
              title="Deactivate table?"
              description="This hides the table from active setup while preserving historical sessions and orders."
              actionLabel="Deactivate"
              onConfirm={() => statusFormRef.current?.requestSubmit()}
            >
              <Button type="button" variant="outline" disabled={isStatusPending}>
                Deactivate
              </Button>
            </ManagementDestructiveDialog>
          ) : (
            <Button type="submit" variant="secondary" disabled={isStatusPending}>
              Reactivate
            </Button>
          )}
        </form>
      </div>
      <StateMessage state={state} />
      <StateMessage state={statusState} />
    </div>
  )
}

export function TableManagementView({
  createAction,
  tables,
  updateAction,
  updateStatusAction
}: TableManagementViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <CreateTableForm action={createAction} />
      <ManagementTable
        rows={tables}
        getRowKey={(table) => table.id}
        emptyState={
          <ManagementEmptyState
            title="No tables"
            description="Create the first table to generate a guest QR path."
          />
        }
        columns={[
          {
            key: 'table',
            header: 'Table',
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
            render: (table) => <code className="text-sm">{table.qrPath}</code>
          },
          {
            key: 'status',
            header: 'Status',
            render: (table) => (
              <Badge variant={table.isActive ? 'success' : 'muted'}>
                {table.isActive ? 'Active' : 'Inactive'}
              </Badge>
            )
          },
          {
            key: 'actions',
            header: 'Edit',
            render: (table) => (
              <TableRowForm
                table={table}
                updateAction={updateAction}
                updateStatusAction={updateStatusAction}
              />
            )
          }
        ]}
      />
    </div>
  )
}
