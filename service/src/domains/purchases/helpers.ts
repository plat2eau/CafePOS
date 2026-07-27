import type { MutationResult } from './types.js'

export function mutationError(message: string, status: number, code: string): MutationResult {
  return {
    ok: false,
    status,
    code,
    message
  }
}

export function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value
}

export function toDateOnly(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value
}

export function normalizeVendor(row: any) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    is_active: row.is_active,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at)
  }
}

export function normalizePurchaseItem(row: any) {
  return {
    id: row.id,
    name: row.name,
    is_active: row.is_active,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at)
  }
}
