'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { EmptyStateCard } from '@/components/AppCards'
import { Badge } from '@/components/ui/badge'
import {
  buildReceiptQrValue,
  formatReceiptTimestamp,
  getReceiptDisplaySettings,
  getReceiptDiscountLabel,
  getReceiptTaxRegistrationLine,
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
  const discountLabel = receiptPayload ? getReceiptDiscountLabel(receiptPayload) : null
  const receiptSettings = receiptPayload ? getReceiptDisplaySettings(receiptPayload) : null
  const taxRegistrationLine = receiptPayload ? getReceiptTaxRegistrationLine(receiptPayload) : null
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null)

  useEffect(() => {
    const qrValue = receiptPayload ? buildReceiptQrValue(receiptPayload) : null

    if (!qrValue) {
      setQrCodeDataUrl(null)
      return
    }

    let isCurrent = true

    QRCode.toDataURL(qrValue, {
      margin: 1,
      width: 240
    })
      .then((dataUrl) => {
        if (isCurrent) {
          setQrCodeDataUrl(dataUrl)
        }
      })
      .catch(() => {
        if (isCurrent) {
          setQrCodeDataUrl(null)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [receiptPayload])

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
            {qrCodeDataUrl ? (
              <>
                <div className="receiptRule" />
                <div className="receiptQrBlock">
                  <p>Scan this QR code to pay.</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCodeDataUrl}
                    alt="Receipt QR code"
                    className="receiptQrImage"
                  />
                </div>
              </>
            ) : null}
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
