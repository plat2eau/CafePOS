import { describe, expect, test } from 'vitest'

import { buildCafeOnboardingChecklist } from '../../service/src/domains/onboarding/checklist.js'

const emptyState = {
  activeMenuCategories: 0,
  activeMenuItems: 0,
  activeTables: 0,
  address: null,
  firstOrderCount: 0,
  phone: null,
  profileName: null,
  receiptFooter: null,
  receiptHeader: null,
  serviceChargePercentage: null,
  staffUsers: 0,
  taxPercentage: null,
  taxRegistrationNumber: null,
  upiId: null
}

describe('owner onboarding checklist', () => {
  test('marks every setup area incomplete when real product state is empty', () => {
    const checklist = buildCafeOnboardingChecklist(emptyState)

    expect(checklist).toMatchObject({
      completedCount: 0,
      totalCount: 9
    })
    expect(checklist.items.every((item) => !item.completed)).toBe(true)
  })

  test('computes completion from settings, resources, and first order state', () => {
    const checklist = buildCafeOnboardingChecklist({
      ...emptyState,
      activeMenuCategories: 1,
      activeMenuItems: 2,
      activeTables: 3,
      address: 'MG Road',
      firstOrderCount: 1,
      profileName: 'CafePOS Test Cafe',
      receiptHeader: 'CafePOS Test Cafe',
      staffUsers: 1,
      taxPercentage: 5
    })
    const byKey = Object.fromEntries(checklist.items.map((item) => [item.key, item]))

    expect(checklist.completedCount).toBe(9)
    expect(byKey.cafeProfile).toMatchObject({ completed: true })
    expect(byKey.paymentTaxSettings).toMatchObject({ completed: true })
    expect(byKey.printerSetup).toMatchObject({ completed: true })
    expect(byKey.firstTestOrder).toMatchObject({ completed: true })
  })
})
