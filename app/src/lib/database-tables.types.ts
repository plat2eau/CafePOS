import type { MenuDatabaseTables } from './database-tables.menu.types'
import type { OrdersDatabaseTables } from './database-tables.orders.types'
import type { PurchasesDatabaseTables } from './database-tables.purchases.types'
import type { TabsDatabaseTables } from './database-tables.tabs.types'

export type DatabaseTables = MenuDatabaseTables & OrdersDatabaseTables & PurchasesDatabaseTables & TabsDatabaseTables
