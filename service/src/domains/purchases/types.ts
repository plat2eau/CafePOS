export type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

export type PurchaseLineInput = {
  purchase_item_id: string
  item_name: string
  quantity: number
  unit: 'kg' | 'g' | 'litre' | 'ml' | 'pcs' | 'pack' | 'box'
  unit_price_cents: number
  line_total_cents: number
}

export type PurchasePayload = {
  purchase: {
    vendor_id: string
    purchase_date: string
    invoice_number: string | null
    payment_status: 'unpaid' | 'partial' | 'paid'
    payment_method: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other' | null
    notes: string | null
    subtotal_cents: number
    tax_cents: number
    discount_cents: number
    total_cents: number
  }
  lines: PurchaseLineInput[]
}
