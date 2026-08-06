import Image from 'next/image'
import QRCode from 'qrcode'
import { notFound } from 'next/navigation'
import ReceiptPrintActions from '@/components/ReceiptPrintActions'
import {
  buildReceiptQrValue,
  formatReceiptTimestamp,
  getReceiptDisplaySettings,
  getReceiptDiscountLabel,
  getReceiptTaxRegistrationLine,
  toReceiptPrice
} from '@/lib/receipt-print'
import { verifyReceiptToken } from '@/lib/receipt-print-server'

type ReceiptPageProps = {
  searchParams: Promise<{
    token?: string
  }>
}

export default async function ReceiptPage({ searchParams }: ReceiptPageProps) {
  const { token } = await searchParams

  if (!token) {
    notFound()
  }

  const payload = verifyReceiptToken(token)

  if (!payload) {
    notFound()
  }

  const responsePath = `/api/print/receipt?token=${encodeURIComponent(token)}`
  const discountLabel = getReceiptDiscountLabel(payload)
  const receiptSettings = getReceiptDisplaySettings(payload)
  const taxRegistrationLine = getReceiptTaxRegistrationLine(payload)
  const qrValue = buildReceiptQrValue(payload)
  const qrCodeDataUrl = qrValue
    ? await QRCode.toDataURL(qrValue, {
        margin: 1,
        width: 240
      })
    : null

  return (
    <main>
      <section className="hero heroShell receiptPageShell">
        <div className="receiptActionBar">
          <ReceiptPrintActions responsePath={responsePath} />
        </div>

        <article className="receiptPaperCard">
          <header className="receiptHeader">
            <h1>{receiptSettings.name}</h1>
            {receiptSettings.address ? <p>{receiptSettings.address}</p> : null}
            {receiptSettings.phone ? <p>{receiptSettings.phone}</p> : null}
            {receiptSettings.receiptHeader ? <p>{receiptSettings.receiptHeader}</p> : null}
            {taxRegistrationLine ? <p>{taxRegistrationLine}</p> : null}
          </header>

          <div className="receiptRule" />

          <div className="receiptMetaBlock">
            <div className="summaryRow">
              <strong>Guest</strong>
              <span>{payload.guestName}</span>
            </div>
            <div className="summaryRow receiptDateRow">
              <strong>Date:</strong>
              <span>{formatReceiptTimestamp(payload.generatedAt)}</span>
            </div>
          </div>

          <div className="receiptRule" />

          <div className="contentStack">
            {payload.orders.map((order) => (
              <section className="receiptOrderBlock" key={order.id}>
                <div className="summaryRow receiptOrderHeader">
                  <strong>Order {order.id.slice(0, 8)}</strong>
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
                      <tr key={`${order.id}-${index}`}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>{toReceiptPrice(item.lineTotalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {order.note ? <p className="receiptNote">Note: {order.note}</p> : null}
                <div className="summaryRow receiptOrderTotal">
                  <span>Order total</span>
                  <strong>{toReceiptPrice(order.totalCents)}</strong>
                </div>
                <div className="receiptRule" />
              </section>
            ))}
          </div>

          <div className="receiptRule" />

          {discountLabel && payload.discountAmountCents ? (
            <>
              <div className="summaryRow receiptDiscountRow">
                <span>{discountLabel}</span>
                <strong>-{toReceiptPrice(payload.discountAmountCents)}</strong>
              </div>
              <div className="receiptRule" />
            </>
          ) : null}

          {payload.serviceChargePercentage && payload.serviceChargeAmountCents ? (
            <>
              <div className="summaryRow receiptDiscountRow">
                <span>Service charge ({payload.serviceChargePercentage}%)</span>
                <strong>{toReceiptPrice(payload.serviceChargeAmountCents)}</strong>
              </div>
              <div className="receiptRule" />
            </>
          ) : null}

          {payload.taxPercentage && payload.taxAmountCents ? (
            <>
              <div className="summaryRow receiptDiscountRow">
                <span>{receiptSettings.taxRegistrationLabel ?? 'Tax'} ({payload.taxPercentage}%)</span>
                <strong>{toReceiptPrice(payload.taxAmountCents)}</strong>
              </div>
              <div className="receiptRule" />
            </>
          ) : null}

          <div className="summaryRow receiptGrandTotal">
            <strong>Grand total</strong>
            <strong>{toReceiptPrice(payload.grandTotalCents)}</strong>
          </div>

          {qrCodeDataUrl ? (
            <>
              <div className="receiptRule" />
              <div className="receiptQrBlock">
                <p>Scan this QR code to pay.</p>
                <Image
                  src={qrCodeDataUrl}
                  alt="Receipt QR code"
                  className="receiptQrImage"
                  width={240}
                  height={240}
                  unoptimized
                />
              </div>
            </>
          ) : null}

          {receiptSettings.receiptFooter ? (
            <>
              <div className="receiptRule" />
              <div className="receiptQrBlock">
                <p>{receiptSettings.receiptFooter}</p>
              </div>
            </>
          ) : null}
        </article>
      </section>
    </main>
  )
}
