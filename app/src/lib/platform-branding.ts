export const platformBranding = {
  appName: 'CafePOS',
  adminAppName: 'CafePOS Admin',
  adminDescription: 'Cafe operations and management portal',
  logoDarkPath: '/cafepos-mark.svg',
  logoLightPath: '/cafepos-mark.svg'
} as const

export const platformReceiptHeader = {
  name: platformBranding.appName,
  address: null,
  phone: null
} as const
