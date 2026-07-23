import type { DatabaseTables } from './database-tables.types'

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: DatabaseTables
    Views: Record<string, never>
    Functions: {
      close_out_check: {
        Args: {
          p_out_check_id: string
        }
        Returns: undefined
      }
      transfer_out_check_to_tab: {
        Args: {
          p_out_check_id: string
          p_tab_account_id: string
        }
        Returns: undefined
      }
      transfer_table_session_to_tab: {
        Args: {
          p_session_id: string
          p_table_id: string
          p_tab_account_id: string
        }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
