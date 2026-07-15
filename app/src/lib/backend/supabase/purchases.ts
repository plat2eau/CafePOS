import { randomUUID } from 'crypto'
import { logApiError } from '@/lib/api-errors'
import { mutationError } from '@/lib/backend/supabase/admin-live-ordering'
import type {
  CreatePurchaseInput,
  CreatePurchaseItemInput,
  CreateVendorInput,
  DeletePurchaseInput,
  PurchaseItemMutationResult,
  PurchaseMutationResult,
  UpdatePurchaseInput,
  UpdatePurchaseItemStatusInput,
  UpdateVendorStatusInput,
  VendorMutationResult
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function createVendor(input: CreateVendorInput): Promise<VendorMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: vendor, error } = await supabase
    .from('vendors')
    .insert({
      name: input.name,
      phone: input.phone,
      address: input.address,
      notes: input.notes
    })
    .select('id, name, phone, address, notes, is_active, created_at, updated_at')
    .single()

  if (error || !vendor) {
    return mutationError('Could not create the vendor.', 500, {
      code: 'vendor_create_failed',
      context: 'admin.vendors.post',
      cause: error
    })
  }

  return {
    ok: true,
    vendor
  }
}

export async function updateVendorStatus({
  vendorId,
  isActive
}: UpdateVendorStatusInput): Promise<VendorMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: vendor, error } = await supabase
    .from('vendors')
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString()
    })
    .eq('id', vendorId)
    .select('id, name, phone, address, notes, is_active, created_at, updated_at')
    .maybeSingle()

  if (error || !vendor) {
    return mutationError('Could not update the vendor.', 500, {
      code: 'vendor_update_failed',
      context: 'admin.vendors.patch',
      cause: error
    })
  }

  return {
    ok: true,
    vendor
  }
}

export async function createPurchaseItem({
  name
}: CreatePurchaseItemInput): Promise<PurchaseItemMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: purchaseItem, error } = await supabase
    .from('purchase_items')
    .insert({
      name
    })
    .select('id, name, is_active, created_at, updated_at')
    .single()

  if (error || !purchaseItem) {
    return mutationError('Could not create the purchase item.', 500, {
      code: 'purchase_item_create_failed',
      context: 'admin.purchaseItems.post',
      cause: error
    })
  }

  return {
    ok: true,
    purchaseItem
  }
}

export async function updatePurchaseItemStatus({
  itemId,
  isActive
}: UpdatePurchaseItemStatusInput): Promise<PurchaseItemMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: purchaseItem, error } = await supabase
    .from('purchase_items')
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString()
    })
    .eq('id', itemId)
    .select('id, name, is_active, created_at, updated_at')
    .maybeSingle()

  if (error || !purchaseItem) {
    return mutationError('Could not update the purchase item.', 500, {
      code: 'purchase_item_update_failed',
      context: 'admin.purchaseItems.patch',
      cause: error
    })
  }

  return {
    ok: true,
    purchaseItem
  }
}

export async function createPurchase({
  payload,
  createdBy
}: CreatePurchaseInput): Promise<PurchaseMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: purchase, error: purchaseError } = await supabase
    .from('purchases')
    .insert({
      ...payload.purchase,
      created_by: createdBy
    })
    .select('id')
    .single()

  if (purchaseError || !purchase) {
    return mutationError('Could not create the purchase.', 500, {
      code: 'purchase_create_failed',
      context: 'admin.purchases.post.createPurchase',
      cause: purchaseError
    })
  }

  const { error: linesError } = await supabase.from('purchase_lines').insert(
    payload.lines.map((line) => ({
      purchase_id: purchase.id,
      ...line
    }))
  )

  if (linesError) {
    const { error: cleanupError } = await supabase.from('purchases').delete().eq('id', purchase.id)
    if (cleanupError) {
      logApiError('admin.purchases.post.cleanupPurchaseAfterLinesFailure', cleanupError)
    }

    return mutationError('Could not save the purchase lines.', 500, {
      code: 'purchase_lines_create_failed',
      context: 'admin.purchases.post.createLines',
      cause: linesError
    })
  }

  return {
    ok: true,
    purchaseId: purchase.id
  }
}

export async function updatePurchase({
  purchaseId,
  payload
}: UpdatePurchaseInput): Promise<PurchaseMutationResult> {
  const supabase = createServerSupabaseClient()
  const now = new Date().toISOString()
  const { data: purchase, error: purchaseError } = await supabase
    .from('purchases')
    .update({
      ...payload.purchase,
      updated_at: now
    })
    .eq('id', purchaseId)
    .select('id')
    .maybeSingle()

  if (purchaseError || !purchase) {
    return mutationError('Could not update the purchase.', 500, {
      code: 'purchase_update_failed',
      context: 'admin.purchases.patch.updatePurchase',
      cause: purchaseError
    })
  }

  const lineRows = payload.lines.map((line) => ({
    id: randomUUID(),
    purchase_id: purchaseId,
    ...line
  }))
  const { error: insertLinesError } = await supabase.from('purchase_lines').insert(lineRows)

  if (insertLinesError) {
    return mutationError('Could not save the updated purchase lines.', 500, {
      code: 'purchase_lines_update_failed',
      context: 'admin.purchases.patch.insertLines',
      cause: insertLinesError
    })
  }

  const retainedLineIds = lineRows.map((line) => line.id).join(',')
  const { error: deleteOldLinesError } = await supabase
    .from('purchase_lines')
    .delete()
    .eq('purchase_id', purchaseId)
    .not('id', 'in', `(${retainedLineIds})`)

  if (deleteOldLinesError) {
    return mutationError('Purchase updated, but old lines could not be removed.', 500, {
      code: 'purchase_old_lines_delete_failed',
      context: 'admin.purchases.patch.deleteOldLines',
      cause: deleteOldLinesError
    })
  }

  return {
    ok: true,
    purchaseId
  }
}

export async function deletePurchase({
  purchaseId
}: DeletePurchaseInput): Promise<PurchaseMutationResult> {
  const supabase = createServerSupabaseClient()
  const { data: purchase, error: purchaseError } = await supabase
    .from('purchases')
    .delete()
    .eq('id', purchaseId)
    .select('id')
    .maybeSingle()

  if (purchaseError || !purchase) {
    return mutationError('Could not remove the purchase.', 500, {
      code: 'purchase_delete_failed',
      context: 'admin.purchases.delete.removePurchase',
      cause: purchaseError
    })
  }

  return {
    ok: true,
    purchaseId
  }
}
