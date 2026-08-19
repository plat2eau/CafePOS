import type { CafeOnboardingChecklist } from '@cafepos/backend-contract'
import type pg from 'pg'

import { getCafeResourceCounts } from '../entitlements/resource-usage.js'

export type CafeOnboardingChecklistState = {
  address: string | null
  firstOrderCount: number
  phone: string | null
  profileName: string | null
  receiptFooter: string | null
  receiptHeader: string | null
  serviceChargePercentage: number | null
  taxPercentage: number | null
  taxRegistrationNumber: string | null
  upiId: string | null
}

type CafeOnboardingSettingsRow = {
  address: string | null
  first_order_count: number
  phone: string | null
  profile_name: string | null
  receipt_footer: string | null
  receipt_header: string | null
  service_charge_percentage: number | string | null
  tax_percentage: number | string | null
  tax_registration_number: string | null
  upi_id: string | null
}

function hasText(value: string | null) {
  return (value?.trim() ?? '').length > 0
}

function toNumber(value: number | string | null) {
  return value === null ? null : Number(value)
}

export function buildCafeOnboardingChecklist(
  state: CafeOnboardingChecklistState & {
    activeMenuCategories: number
    activeMenuItems: number
    activeTables: number
    staffUsers: number
  }
): CafeOnboardingChecklist {
  const receiptReady = hasText(state.receiptHeader) || hasText(state.receiptFooter)
  const paymentTaxReady =
    hasText(state.upiId) ||
    hasText(state.taxRegistrationNumber) ||
    state.taxPercentage !== null ||
    state.serviceChargePercentage !== null
  const items = [
    {
      completed: hasText(state.profileName) && (hasText(state.address) || hasText(state.phone)),
      key: 'cafeProfile',
      label: 'Cafe profile',
      supportingText: 'Name plus one contact detail is set.'
    },
    {
      completed: state.activeTables > 0,
      key: 'tables',
      label: 'Tables',
      supportingText: 'At least one active table is ready.'
    },
    {
      completed: state.activeMenuCategories > 0,
      key: 'menuCategories',
      label: 'Menu categories',
      supportingText: 'At least one active category is ready.'
    },
    {
      completed: state.activeMenuItems > 0,
      key: 'menuItems',
      label: 'Menu items',
      supportingText: 'At least one available item is ready.'
    },
    {
      completed: state.staffUsers > 0,
      key: 'staff',
      label: 'Staff',
      supportingText: 'At least one non-owner user is invited or active.'
    },
    {
      completed: receiptReady,
      key: 'receiptSettings',
      label: 'Receipt settings',
      supportingText: 'Receipt header or footer is set.'
    },
    {
      completed: paymentTaxReady,
      key: 'paymentTaxSettings',
      label: 'Payment and tax settings',
      supportingText: 'UPI, tax, service charge, or tax number is set.'
    },
    {
      completed: receiptReady && state.activeTables > 0,
      key: 'printerSetup',
      label: 'Printer setup',
      supportingText: 'Receipt settings and table setup are ready for test printing.'
    },
    {
      completed: state.firstOrderCount > 0,
      key: 'firstTestOrder',
      label: 'First test order',
      supportingText: 'At least one order has been placed.'
    }
  ]

  return {
    completedCount: items.filter((item) => item.completed).length,
    items,
    totalCount: items.length
  }
}

export async function getCafeOnboardingChecklist(
  pool: pg.Pool,
  cafeId: string
): Promise<CafeOnboardingChecklist> {
  const [settings, counts] = await Promise.all([
    pool.query<CafeOnboardingSettingsRow>(
      `
        select
          coalesce(nullif(trim(settings.display_name), ''), cafes.name) as profile_name,
          settings.address,
          settings.phone,
          settings.receipt_header,
          settings.receipt_footer,
          settings.upi_id,
          settings.tax_percentage,
          settings.service_charge_percentage,
          settings.tax_registration_number,
          (
            select count(*)::int
            from public.orders
            where cafe_id = $1
          ) as first_order_count
        from public.cafes
        left join public.cafe_settings as settings on settings.cafe_id = cafes.id
        where cafes.id = $1
        limit 1
      `,
      [cafeId]
    ),
    getCafeResourceCounts(pool, cafeId)
  ])
  const row = settings.rows[0]

  return buildCafeOnboardingChecklist({
    activeMenuCategories: counts.activeMenuCategories,
    activeMenuItems: counts.activeMenuItems,
    activeTables: counts.activeTables,
    address: row?.address ?? null,
    firstOrderCount: row?.first_order_count ?? 0,
    phone: row?.phone ?? null,
    profileName: row?.profile_name ?? null,
    receiptFooter: row?.receipt_footer ?? null,
    receiptHeader: row?.receipt_header ?? null,
    serviceChargePercentage: toNumber(row?.service_charge_percentage ?? null),
    staffUsers: counts.staffUsers,
    taxPercentage: toNumber(row?.tax_percentage ?? null),
    taxRegistrationNumber: row?.tax_registration_number ?? null,
    upiId: row?.upi_id ?? null
  })
}
