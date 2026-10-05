export type MenuDatabaseTables = {
      menu_categories: {
        Row: {
          cafe_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          cafe_id: string
          created_at?: string
          id: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          cafe_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          diet_type: 'veg' | 'egg' | 'non-veg' | null
          full_price_cents: number | null
          half_price_cents: number | null
          id: string
          image_url: string | null
          is_available: boolean
          name: string
          price_cents: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          diet_type?: 'veg' | 'egg' | 'non-veg' | null
          full_price_cents?: number | null
          half_price_cents?: number | null
          id: string
          image_url?: string | null
          is_available?: boolean
          name: string
          price_cents: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          diet_type?: 'veg' | 'egg' | 'non-veg' | null
          full_price_cents?: number | null
          half_price_cents?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          name?: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'menu_items_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'menu_categories'
            referencedColumns: ['id']
          }
        ]
      }
      tables: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          qr_code: string | null
          label: string
        }
        Insert: {
          created_at?: string
          id: string
          is_active?: boolean
          label: string
          qr_code?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          qr_code?: string | null
          label?: string
        }
        Relationships: []
      }
}
