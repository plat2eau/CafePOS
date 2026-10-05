'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { DeleteQrMappingDialog } from './DeleteQrMappingDialog'
import type { AdminTable } from '@cafepos/backend-contract'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ManagementDrawer, ManagementFormField } from '@/features/management-ui'
import { DownloadTableQrButton } from './DownloadTableQrButton'
import { useTableQrMappings } from './useTableQrMappings'

export function TableQrMappingsDrawer({ table, onClose }: { table: AdminTable | null; onClose: () => void }) {
  const { mappings, input, setInput, pending, message, error, load, remove } = useTableQrMappings(table?.id)
  const [deleteToken, setDeleteToken] = useState<string | null>(null)
  return (
    <>
    <DeleteQrMappingDialog token={deleteToken} tableLabel={table?.label ?? 'this table'} pending={pending} error={error}
      onCancel={() => setDeleteToken(null)} onDelete={() => { if (deleteToken) void remove(deleteToken).then(ok => { if (ok) setDeleteToken(null) }) }} />
    <ManagementDrawer open={Boolean(table)} onOpenChange={(open) => { if (!open && !pending) onClose() }}
      title={`QR mappings for ${table?.label ?? 'table'}`} description="All attached QR links open this table.">
      <div className="flex flex-col gap-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        {message ? <p role="status">{message}</p> : null}
        {!pending && !mappings.length ? <p className="text-sm text-muted-foreground">No QR links attached yet.</p> : null}
        <ul className="space-y-2 p-0">{mappings.map(mapping => <li key={mapping.token} className="flex items-center gap-2 rounded-xl border border-border bg-[var(--card-bg)] p-3">
          <a className="min-w-0 flex-1 break-all text-sm text-primary underline" href={mapping.qrPath} target="_blank" rel="noreferrer">{mapping.qrPath}</a>
          <DownloadTableQrButton token={mapping.token} />
          <Button type="button" variant="soft" size="icon" className="size-9 shrink-0 text-destructive hover:text-destructive"
            aria-label={`Delete QR mapping ${mapping.token}`} title="Delete mapping" disabled={pending} onClick={() => setDeleteToken(mapping.token)}>
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </li>)}</ul>
        <form onSubmit={event => { event.preventDefault(); void load(input) }} className="space-y-4">
          <ManagementFormField htmlFor="table-qr-hash" label="QR hash or link" description="Paste the UUID or the printed /q/ link.">
            <Input id="table-qr-hash" value={input} onChange={event => setInput(event.target.value)} required disabled={pending} />
          </ManagementFormField>
          <Button type="submit" disabled={pending || !input.trim()}>{pending ? 'Loading...' : 'Attach QR'}</Button>
        </form>
      </div>
    </ManagementDrawer>
    </>
  )
}
