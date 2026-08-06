import { z } from 'zod'

export const vendorRequestSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: z.string().trim().max(80).nullable(),
  address: z.string().trim().max(500).nullable(),
  notes: z.string().trim().max(1000).nullable()
})

export const statusRequestSchema = z.object({
  isActive: z.boolean()
})

export const purchaseItemRequestSchema = z.object({
  name: z.string().trim().min(1).max(160)
})

export const purchasePayloadSchema = z.object({
  purchase: z.object({
    vendor_id: z.string().uuid(),
    purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    invoice_number: z.string().max(120).nullable(),
    payment_status: z.enum(['unpaid', 'partial', 'paid']),
    payment_method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).nullable(),
    notes: z.string().max(1000).nullable(),
    subtotal_cents: z.number().int().nonnegative(),
    tax_cents: z.number().int().nonnegative(),
    discount_cents: z.number().int().nonnegative(),
    total_cents: z.number().int().nonnegative()
  }),
  lines: z.array(
    z.object({
      purchase_item_id: z.string().uuid(),
      item_name: z.string().min(1).max(160),
      quantity: z.number().positive(),
      unit: z.enum(['kg', 'g', 'litre', 'ml', 'pcs', 'pack', 'box']),
      unit_price_cents: z.number().int().nonnegative(),
      line_total_cents: z.number().int().nonnegative()
    })
  ).min(1)
})

export const createPurchaseRequestSchema = z.object({
  payload: purchasePayloadSchema
})

export const updatePurchaseRequestSchema = z.object({
  payload: purchasePayloadSchema
})
