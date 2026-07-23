import type { SyntheticEvent } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminOrder, AdminSession } from '@/lib/admin-data'
import { formatTimestamp } from './helpers'

type KotPrintDialogProps = {
  session: AdminSession | null
  orders: AdminOrder[]
  tableLabel: string
  pendingTableId: string | null
  launchMessage: string | null
  printFrameUrl: string | null
  onClose: () => void
  onLaunchPrint: (platform: 'android' | 'ios') => void
  onPrintWindows: () => void
  onFrameLoad: (event: SyntheticEvent<HTMLIFrameElement>) => void
}

export function KotPrintDialog({
  session,
  orders,
  tableLabel,
  pendingTableId,
  launchMessage,
  printFrameUrl,
  onClose,
  onLaunchPrint,
  onPrintWindows,
  onFrameLoad
}: KotPrintDialogProps) {
  return (
    <>
      <Dialog
        open={Boolean(session)}
        onOpenChange={(open) => {
          if (!open && !pendingTableId) {
            onClose()
          }
        }}
      >
        <DialogContent
          onEscapeKeyDown={(event) => {
            if (pendingTableId) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (pendingTableId) {
              event.preventDefault()
            }
          }}
        >
          {session ? (
            <>
              <DialogHeader>
                <p className="eyebrow">Kitchen order ticket</p>
                <DialogTitle>Print KOT for {tableLabel}</DialogTitle>
                <DialogDescription>
                  This ticket includes item names, portions, quantities, and order notes only.
                </DialogDescription>
              </DialogHeader>

              <div className="dialogSummary">
                <SummaryRow>
                  <span>Guest</span>
                  <strong>{session.guest_name}</strong>
                </SummaryRow>
                <SummaryRow>
                  <span>Orders</span>
                  <strong>{orders.length}</strong>
                </SummaryRow>
              </div>

              <div className="kotDialogPreview">
                {orders.map((order) => (
                  <section className="kotDialogOrder" key={order.id}>
                    <SummaryRow>
                      <strong>Order {order.id.slice(0, 8)}</strong>
                      <span>{formatTimestamp(order.created_at)}</span>
                    </SummaryRow>
                    <p className="finePrint">By {order.ordered_by_name}</p>
                    <table className="receiptItemsTable">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id}>
                            <td>{item.portion ? `${item.item_name} (${item.portion})` : item.item_name}</td>
                            <td>{item.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {order.note ? <p className="receiptNote">Note: {order.note}</p> : null}
                  </section>
                ))}
              </div>

              {launchMessage ? <p className="finePrint">{launchMessage}</p> : null}

              <div className="kotPrintChooser">
                <h3>Print</h3>
                <div className="kotPrintIconRow" role="group" aria-label="Print KOT options">
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingTableId !== null}
                    onClick={onPrintWindows}
                    aria-label="Print KOT on Windows"
                  >
                    <span aria-hidden="true">WIN</span>
                    <strong>Windows</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingTableId !== null}
                    onClick={() => onLaunchPrint('android')}
                    aria-label="Print KOT on Android"
                  >
                    <span aria-hidden="true">A</span>
                    <strong>Android</strong>
                  </button>
                  <button
                    type="button"
                    className="kotPrintIconButton"
                    disabled={pendingTableId !== null}
                    onClick={() => onLaunchPrint('ios')}
                    aria-label="Print KOT on iOS"
                  >
                    <span aria-hidden="true">i</span>
                    <strong>iOS</strong>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {printFrameUrl ? (
        <iframe
          title="KOT print frame"
          src={printFrameUrl}
          className="hiddenPrintFrame"
          onLoad={onFrameLoad}
        />
      ) : null}
    </>
  )
}

