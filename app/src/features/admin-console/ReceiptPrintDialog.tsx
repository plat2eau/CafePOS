import type { SyntheticEvent } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { SummaryRow } from '@/components/ui/summary-row'
import {
  getReceiptDisplaySettings,
  hasReceiptUpiId,
  missingUpiIdMessage,
  type ReceiptPayload
} from '@/lib/receipt-print'
import { toPrice } from './helpers'

type ReceiptPrintDialogProps = {
  launchMessage: string | null
  onClose: () => void
  onFrameLoad: (event: SyntheticEvent<HTMLIFrameElement>) => void
  onLaunchPrint: (platform: 'android' | 'ios') => void
  onPrintWindows: () => void
  printFrameUrl: string | null
  target: {
    label: string
    payload: ReceiptPayload
  } | null
  isOpeningReceipt: boolean
}

export function ReceiptPrintDialog({
  isOpeningReceipt,
  launchMessage,
  onClose,
  onFrameLoad,
  onLaunchPrint,
  onPrintWindows,
  printFrameUrl,
  target
}: ReceiptPrintDialogProps) {
  const receiptSettings = target ? getReceiptDisplaySettings(target.payload) : null
  const isUpiMissing = target ? !hasReceiptUpiId(target.payload) : false

  return (
    <>
      <Dialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open && !isOpeningReceipt) {
            onClose()
          }
        }}
      >
        <DialogContent
          onEscapeKeyDown={(event) => {
            if (isOpeningReceipt) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (isOpeningReceipt) {
              event.preventDefault()
            }
          }}
        >
          {target ? (
            <>
              <DialogHeader>
                <p className="eyebrow">Receipt</p>
                <DialogTitle>Print receipt for {target.label}</DialogTitle>
                <DialogDescription>
                  This receipt includes billable order items, totals, and payment QR.
                </DialogDescription>
              </DialogHeader>

              <div className="dialogSummary">
                <SummaryRow>
                  <span>Guest</span>
                  <strong>{target.payload.guestName}</strong>
                </SummaryRow>
                <SummaryRow>
                  <span>Orders</span>
                  <strong>{target.payload.orders.length}</strong>
                </SummaryRow>
                <SummaryRow>
                  <span>Amount total</span>
                  <strong>{toPrice(target.payload.subtotalCents)}</strong>
                </SummaryRow>
                {target.payload.discountAmountCents ? (
                  <SummaryRow>
                    <span>Discount</span>
                    <strong>-{toPrice(target.payload.discountAmountCents)}</strong>
                  </SummaryRow>
                ) : null}
                {target.payload.serviceChargePercentage && target.payload.serviceChargeAmountCents ? (
                  <SummaryRow>
                    <span>Service charge ({target.payload.serviceChargePercentage}%)</span>
                    <strong>{toPrice(target.payload.serviceChargeAmountCents)}</strong>
                  </SummaryRow>
                ) : null}
                {target.payload.taxPercentage && target.payload.taxAmountCents ? (
                  <SummaryRow>
                    <span>{receiptSettings?.taxRegistrationLabel ?? 'Tax'} ({target.payload.taxPercentage}%)</span>
                    <strong>{toPrice(target.payload.taxAmountCents)}</strong>
                  </SummaryRow>
                ) : null}
                <SummaryRow variant="total">
                  <span>Grand total</span>
                  <strong>{toPrice(target.payload.grandTotalCents)}</strong>
                </SummaryRow>
              </div>

              {isUpiMissing ? (
                <Alert variant="warning">
                  <AlertTitle>{missingUpiIdMessage}</AlertTitle>
                  <AlertDescription>
                    Receipt printing will continue, but the payment QR code will not be generated.
                  </AlertDescription>
                </Alert>
              ) : launchMessage ? (
                <p className="finePrint">{launchMessage}</p>
              ) : null}

              <div className="kotPrintChooser">
                <h3>Print</h3>
                <div className="kotPrintIconRow" role="group" aria-label="Print receipt options">
                  <PrintChoice
                    label="Windows"
                    icon="WIN"
                    disabled={isOpeningReceipt}
                    onClick={onPrintWindows}
                  />
                  <PrintChoice
                    label="Android"
                    icon="A"
                    disabled={isOpeningReceipt}
                    onClick={() => onLaunchPrint('android')}
                  />
                  <PrintChoice
                    label="iOS"
                    icon="i"
                    disabled={isOpeningReceipt}
                    onClick={() => onLaunchPrint('ios')}
                  />
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {printFrameUrl ? (
        <iframe
          title="Receipt print frame"
          src={printFrameUrl}
          className="hiddenPrintFrame"
          onLoad={onFrameLoad}
        />
      ) : null}
    </>
  )
}

type PrintChoiceProps = {
  disabled: boolean
  icon: string
  label: string
  onClick: () => void
}

function PrintChoice({ disabled, icon, label, onClick }: PrintChoiceProps) {
  return (
    <button
      type="button"
      className="kotPrintIconButton"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Print receipt on ${label}`}
    >
      <span aria-hidden="true">{icon}</span>
      <strong>{label}</strong>
    </button>
  )
}
