import type { CafeMembershipRole } from '@cafepos/backend-contract'

export type CafeFeatureKey =
  | 'advancedAnalytics'
  | 'basicReports'
  | 'csvExports'
  | 'multiOutlet'
  | 'nativePrinterBridge'
  | 'purchaseTracking'
  | 'tabs'

export type CafeFeatureSource = 'fallback' | 'override' | 'plan'

export type CafeFeatureDefinition = {
  allowedRoles?: readonly CafeMembershipRole[]
  dbKey: string
  key: CafeFeatureKey
  label: string
}

export const cafeFeatureDefinitions = [
  {
    dbKey: 'advanced_analytics',
    key: 'advancedAnalytics',
    label: 'Advanced analytics'
  },
  {
    dbKey: 'basic_reports',
    key: 'basicReports',
    label: 'Basic reports'
  },
  {
    allowedRoles: ['owner', 'admin'],
    dbKey: 'csv_exports',
    key: 'csvExports',
    label: 'CSV exports'
  },
  {
    dbKey: 'multi_outlet',
    key: 'multiOutlet',
    label: 'Multi-outlet'
  },
  {
    dbKey: 'native_printer_bridge',
    key: 'nativePrinterBridge',
    label: 'Native printer bridge'
  },
  {
    dbKey: 'purchase_tracking',
    key: 'purchaseTracking',
    label: 'Purchase tracking'
  },
  {
    dbKey: 'tabs',
    key: 'tabs',
    label: 'Tabs'
  }
] as const satisfies readonly CafeFeatureDefinition[]

export function getCafeFeatureDefinition(key: CafeFeatureKey): CafeFeatureDefinition {
  const definition = cafeFeatureDefinitions.find((feature) => feature.key === key)

  if (!definition) {
    throw new Error(`Unknown cafe feature key: ${key}`)
  }

  return definition
}

export function getCafeFeatureDefinitionByDbKey(dbKey: string): CafeFeatureDefinition | null {
  return cafeFeatureDefinitions.find((feature) => feature.dbKey === dbKey) ?? null
}
