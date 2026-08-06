export const platformBranding = {
  appName: 'OrderDesk',
  adminAppName: 'OrderDesk Admin',
  tagline: 'Automated ordering and billing for modern food businesses.',
  adminDescription: 'Automated ordering, billing, and cafe operations portal',
  exampleStaffEmail: 'staff@orderdesk.app',
  logoDarkPath: '/cafepos-mark.svg',
  logoLightPath: '/cafepos-mark.svg'
} as const

export const platformReceiptHeader = {
  name: platformBranding.appName,
  address: null,
  phone: null
} as const
