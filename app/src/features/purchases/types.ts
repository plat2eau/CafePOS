import type {
  PurchasePaymentMethod,
  PurchasePaymentStatus,
  PurchaseUnit
} from '@/lib/purchase-options'
import type { AdminPurchasesData } from '@/lib/admin-data'

export type FlashState = {
  tone: 'success' | 'error'
  message: string
}

export type PurchaseLineDraft = {
  localId: string
  purchaseItemId: string
  quantity: string
  unit: PurchaseUnit
  unitPrice: string
  totalPrice: string
}

export type PurchaseDraft = {
  editingPurchaseId: string | null
  vendorId: string
  purchaseDate: string
  invoiceNumber: string
  paymentStatus: PurchasePaymentStatus
  paymentMethod: PurchasePaymentMethod | ''
  notes: string
  tax: string
  discount: string
  lines: PurchaseLineDraft[]
}

export type ActiveCreatePanel = 'purchase' | 'vendor' | 'item' | null

export type RemovePurchaseTarget = {
  id: string
  vendorName: string
  totalCents: number
}

export type AdminPurchasesClientProps = {
  initialData: AdminPurchasesData
}

