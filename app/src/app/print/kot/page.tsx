import { notFound } from 'next/navigation'
import ReceiptPrintActions from '@/components/ReceiptPrintActions'
import { cafeReceiptHeader, formatReceiptTimestamp } from '@/lib/receipt-print'
import { verifyKotToken } from '@/lib/kot-print-server'

type KotPageProps = {
  searchParams: Promise<{
    token?: string
  }>
}

export default async function KotPage({ searchParams }: KotPageProps) {
  const { token } = await searchParams

  if (!token) {
    notFound()
  }

  const payload = verifyKotToken(token)

  if (!payload) {
    notFound()
  }

  const responsePath = `/api/print/kot?token=${encodeURIComponent(token)}`

  return (
    <main>
      <section className="hero heroShell receiptPageShell">
        <div className="receiptActionBar">
          <ReceiptPrintActions responsePath={responsePath} />
        </div>

        <article className="receiptPaperCard">
          <header className="receiptHeader">
            <h1>{cafeReceiptHeader.name}</h1>
            <p>Kitchen Order Ticket</p>
          </header>

          <div className="receiptRule" />

          <div className="receiptMetaBlock">
            <div className="summaryRow">
              <strong>Table</strong>
              <span>{payload.tableLabel}</span>
            </div>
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
                  <span>{formatReceiptTimestamp(order.createdAt)}</span>
                </div>
                <p className="finePrint">By {order.orderedByName}</p>
                <table className="receiptItemsTable">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item, index) => (
                      <tr key={`${order.id}-${index}`}>
                        <td>{item.portion ? `${item.name} (${item.portion})` : item.name}</td>
                        <td>{item.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {order.note ? <p className="receiptNote">Note: {order.note}</p> : null}
                <div className="receiptRule" />
              </section>
            ))}
          </div>
        </article>
      </section>
    </main>
  )
}
