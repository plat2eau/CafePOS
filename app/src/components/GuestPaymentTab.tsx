'use client'

import { EmptyStateCard } from '@/components/AppCards'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  buildReceiptQrValue,
  formatReceiptTimestamp,
  getReceiptDisplaySettings,
  getReceiptDiscountLabel,
  getReceiptTaxRegistrationLine,
  hasReceiptUpiId,
  missingUpiIdMessage,
  toReceiptPrice,
  type ReceiptPayload
} from '@/lib/receipt-print'

type GuestPaymentTabProps = {
  accessibleSessionId: string | null
  adminPreview?: boolean
  receiptPayload: ReceiptPayload | null
}

export default function GuestPaymentTab({
  accessibleSessionId,
  adminPreview = false,
  receiptPayload
}: GuestPaymentTabProps) {
  const openUpi = () => {
    if (!receiptPayload) {
      return
    }

    const upiUrl = buildReceiptQrValue(receiptPayload, { includeAmount: false })

    if (!upiUrl) {
      return
    }

    const paymentWindow = window.open(upiUrl, '_blank', 'noopener,noreferrer')

    if (!paymentWindow) {
      window.location.href = upiUrl
    }
  }
  const discountLabel = receiptPayload ? getReceiptDiscountLabel(receiptPayload) : null
  const receiptSettings = receiptPayload ? getReceiptDisplaySettings(receiptPayload) : null
  const taxRegistrationLine = receiptPayload ? getReceiptTaxRegistrationLine(receiptPayload) : null
  const canPayByUpi = receiptPayload ? hasReceiptUpiId(receiptPayload) : false

  return (
    <div className="sectionStack gap-3.5">
      <div className="flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-start max-sm:gap-2 [&_h2]:m-0 [&_h2]:text-[clamp(1.05rem,1.8vw,1.3rem)] [&_h2]:leading-[1.1]">
        <h2>Payment</h2>
        {accessibleSessionId && adminPreview ? (
          <div className="metaPillRow">
            <Badge variant="meta">Admin preview mode</Badge>
          </div>
        ) : null}
      </div>

      {!accessibleSessionId ? (
        <EmptyStateCard
          eyebrow="Session required"
          title="No linked table session"
          description="Start a table session before trying to view the payment receipt."
          tone="support"
          density="default"
        />
      ) : !receiptPayload || receiptPayload.orders.length === 0 ? (
        <EmptyStateCard
          eyebrow="Nothing to pay yet"
          title="Your receipt is empty"
          description="Place an order from the menu tab and the payment receipt will appear here."
          density="default"
        />
      ) : (
        <>
          {canPayByUpi ? (
            <div className="pt-1">
              <Button
                type="button"
                className="min-h-[42px] w-full rounded-full font-semibold dark:border-[rgb(var(--accent-rgb)/0.5)] dark:bg-[rgb(var(--accent-rgb)/1)] dark:text-[#08131f] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_8px_18px_rgb(3_10_20/0.18)]"
                onClick={openUpi}
              >
                Pay by UPI
              </Button>
            </div>
          ) : (
            <Alert variant="warning">
              <AlertTitle>{missingUpiIdMessage}</AlertTitle>
              <AlertDescription>
                UPI payment is unavailable. Please ask cafe staff for another payment option.
              </AlertDescription>
            </Alert>
          )}

          <article className="receiptPaperCard w-[min(420px,100%)] px-[18px] py-[22px_24px] max-sm:px-4 max-sm:py-5">
            {receiptSettings ? (
              <header className="receiptHeader">
                <h1>{receiptSettings.name}</h1>
                {receiptSettings.address ? <p>{receiptSettings.address}</p> : null}
                {receiptSettings.phone ? <p>{receiptSettings.phone}</p> : null}
                {receiptSettings.receiptHeader ? <p>{receiptSettings.receiptHeader}</p> : null}
                {taxRegistrationLine ? <p>{taxRegistrationLine}</p> : null}
              </header>
            ) : null}

            <div className="receiptRule" />

            <div className="receiptMetaBlock">
              <div className="summaryRow">
                <strong>Guest</strong>
                <span>{receiptPayload.guestName}</span>
              </div>
              <div className="summaryRow receiptDateRow">
                <strong>Date:</strong>
                <span>{formatReceiptTimestamp(receiptPayload.generatedAt)}</span>
              </div>
            </div>

            <div className="receiptRule" />

            {receiptPayload.orders.map((order) => (
              <section className="receiptOrderBlock" key={order.id}>
                <div className="summaryRow receiptOrderHeader">
                  <strong>Order {order.id.slice(0, 8)}</strong>
                  <span>{formatReceiptTimestamp(order.createdAt)}</span>
                </div>
                <table className="receiptItemsTable">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Qty</th>
                      <th>Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item, index) => (
                      <tr key={`${order.id}-${item.name}-${index}`}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>{toReceiptPrice(item.lineTotalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {order.note ? <p className="mt-2.5 mb-0 text-[0.88rem] text-[var(--muted)]">Note: {order.note}</p> : null}
                <div className="summaryRow receiptOrderTotal">
                  <span>Order total</span>
                  <strong>{toReceiptPrice(order.totalCents)}</strong>
                </div>
                <div className="receiptRule" />
              </section>
            ))}

            <div className="summaryRow receiptDiscountRow">
              <span>Subtotal</span>
              <strong>{toReceiptPrice(receiptPayload.subtotalCents)}</strong>
            </div>
            {discountLabel && receiptPayload.discountAmountCents ? (
              <>
                <div className="receiptRule" />
                <div className="summaryRow receiptDiscountRow">
                  <span>{discountLabel}</span>
                  <strong>-{toReceiptPrice(receiptPayload.discountAmountCents)}</strong>
                </div>
              </>
            ) : null}
            {receiptPayload.serviceChargePercentage && receiptPayload.serviceChargeAmountCents ? (
              <>
                <div className="receiptRule" />
                <div className="summaryRow receiptDiscountRow">
                  <span>Service charge ({receiptPayload.serviceChargePercentage}%)</span>
                  <strong>{toReceiptPrice(receiptPayload.serviceChargeAmountCents)}</strong>
                </div>
              </>
            ) : null}
            {receiptPayload.taxPercentage && receiptPayload.taxAmountCents ? (
              <>
                <div className="receiptRule" />
                <div className="summaryRow receiptDiscountRow">
                  <span>{receiptSettings?.taxRegistrationLabel ?? 'Tax'} ({receiptPayload.taxPercentage}%)</span>
                  <strong>{toReceiptPrice(receiptPayload.taxAmountCents)}</strong>
                </div>
              </>
            ) : null}

            <div className="receiptRule" />

            <div className="summaryRow receiptGrandTotal">
              <strong>Total</strong>
              <strong>{toReceiptPrice(receiptPayload.grandTotalCents)}</strong>
            </div>
            {receiptSettings?.receiptFooter ? (
              <>
                <div className="receiptRule" />
                <p className="m-0 text-center text-[0.9rem] text-[var(--muted)]">
                  {receiptSettings.receiptFooter}
                </p>
              </>
            ) : null}
          </article>
        </>
      )}
    </div>
  )
}
