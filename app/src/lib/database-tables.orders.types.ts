export type OrdersDatabaseTables = {
      order_items: {
        Row: {
          created_at: string
          id: string
          item_name: string
          line_total_cents: number
          menu_item_id: string | null
          order_id: string
          portion: 'half' | 'full' | null
          quantity: number
          unit_price_cents: number
        }
        Insert: {
          created_at?: string
          id?: string
          item_name: string
          line_total_cents: number
          menu_item_id: string | null
          order_id: string
          portion?: 'half' | 'full' | null
          quantity: number
          unit_price_cents: number
        }
        Update: {
          created_at?: string
          id?: string
          item_name?: string
          line_total_cents?: number
          menu_item_id?: string | null
          order_id?: string
          portion?: 'half' | 'full' | null
          quantity?: number
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: 'order_items_menu_item_id_fkey'
            columns: ['menu_item_id']
            isOneToOne: false
            referencedRelation: 'menu_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'orders'
            referencedColumns: ['id']
          }
        ]
      }
      orders: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          note: string | null
          out_check_id: string | null
          ordered_by_name: string
          ordered_by_phone: string
          order_type: 'table' | 'out'
          session_id: string | null
          status: 'placed' | 'preparing' | 'served' | 'cancelled'
          table_id: string | null
          total_cents: number
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          out_check_id?: string | null
          ordered_by_name: string
          ordered_by_phone: string
          order_type?: 'table' | 'out'
          session_id?: string | null
          status?: 'placed' | 'preparing' | 'served' | 'cancelled'
          table_id?: string | null
          total_cents?: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          out_check_id?: string | null
          ordered_by_name?: string
          ordered_by_phone?: string
          order_type?: 'table' | 'out'
          session_id?: string | null
          status?: 'placed' | 'preparing' | 'served' | 'cancelled'
          table_id?: string | null
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'orders_out_check_id_fkey'
            columns: ['out_check_id']
            isOneToOne: false
            referencedRelation: 'out_checks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'orders_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'table_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'orders_table_id_fkey'
            columns: ['table_id']
            isOneToOne: false
            referencedRelation: 'tables'
            referencedColumns: ['id']
          }
        ]
      }
      out_checks: {
        Row: {
          closed_at: string | null
          created_at: string
          customer_name: string
          customer_phone: string | null
          id: string
          status: 'open' | 'closed'
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          customer_name: string
          customer_phone?: string | null
          id?: string
          status?: 'open' | 'closed'
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          customer_name?: string
          customer_phone?: string | null
          id?: string
          status?: 'open' | 'closed'
        }
        Relationships: []
      }
      service_requests: {
        Row: {
          created_at: string
          id: string
          note: string | null
          request_type: 'payment' | 'assistance'
          resolved_at: string | null
          session_id: string
          status: 'open' | 'resolved'
          table_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          request_type: 'payment' | 'assistance'
          resolved_at?: string | null
          session_id: string
          status?: 'open' | 'resolved'
          table_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          request_type?: 'payment' | 'assistance'
          resolved_at?: string | null
          session_id?: string
          status?: 'open' | 'resolved'
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'service_requests_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'table_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_requests_table_id_fkey'
            columns: ['table_id']
            isOneToOne: false
            referencedRelation: 'tables'
            referencedColumns: ['id']
          }
        ]
      }
      table_sessions: {
        Row: {
          closed_at: string | null
          closed_reason: string | null
          created_at: string
          guest_name: string
          guest_phone: string | null
          id: string
          last_active_at: string
          session_pin: string
          started_at: string
          status: 'active' | 'closed'
          table_id: string
        }
        Insert: {
          closed_at?: string | null
          closed_reason?: string | null
          created_at?: string
          guest_name: string
          guest_phone?: string | null
          id?: string
          last_active_at?: string
          session_pin?: string
          started_at?: string
          status?: 'active' | 'closed'
          table_id: string
        }
        Update: {
          closed_at?: string | null
          closed_reason?: string | null
          created_at?: string
          guest_name?: string
          guest_phone?: string | null
          id?: string
          last_active_at?: string
          session_pin?: string
          started_at?: string
          status?: 'active' | 'closed'
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'table_sessions_table_id_fkey'
            columns: ['table_id']
            isOneToOne: false
            referencedRelation: 'tables'
            referencedColumns: ['id']
          }
        ]
      }
}
