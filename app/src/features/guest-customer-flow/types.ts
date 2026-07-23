export type CustomerTab = 'menu' | 'orders' | 'payment'

export function getCustomerTab(value: string | null): CustomerTab {
  if (value === 'orders' || value === 'payment') {
    return value
  }

  return 'menu'
}
