export type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

export type TabAccountRow = {
  id: string
  name: string
  phone: string
  is_active: boolean
  created_at: Date
  updated_at: Date
}

export type TabChargeRow = {
  id: string
  tab_account_id: string
  source_type: 'table_session' | 'out_check'
  table_session_id: string | null
  out_check_id: string | null
  amount_cents: number
  order_count: number
  created_at: Date
}

export type TabPaymentRow = {
  id: string
  tab_account_id: string
  amount_cents: number
  created_at: Date
}
