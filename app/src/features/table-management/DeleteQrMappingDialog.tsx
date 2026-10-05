import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

export function DeleteQrMappingDialog({ token, tableLabel, pending, error, onCancel, onDelete }: {
  token: string | null; tableLabel: string; pending: boolean; error: string | null; onCancel: () => void; onDelete: () => void
}) {
  return (
    <AlertDialog open={Boolean(token)} onOpenChange={open => { if (!open && !pending) onCancel() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete QR mapping?</AlertDialogTitle>
          <AlertDialogDescription>
            This printed QR will stop opening {tableLabel}. Other QR links and the table’s current session will stay unchanged.
            <span className="mt-3 block break-all font-mono text-xs">/q/{token}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={pending} onClick={onDelete}>{pending ? 'Deleting...' : 'Delete mapping'}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
