import { z } from 'zod'

export const serviceErrorCodeSchema = z.enum([
  'bad_request',
  'not_found',
  'conflict',
  'unauthorized',
  'forbidden',
  'request_error',
  'internal_server_error',
  'service_unavailable'
])

export const serviceErrorResponseSchema = z.object({
  error: z.object({
    code: serviceErrorCodeSchema,
    message: z.string(),
    requestId: z.string()
  })
})

export const healthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.literal('cafepos-service'),
  uptimeSeconds: z.number().int().nonnegative(),
  timestamp: z.string().datetime()
})

export const readinessResponseSchema = z.object({
  ok: z.boolean(),
  database: z.enum(['reachable', 'unreachable']),
  service: z.literal('cafepos-service'),
  timestamp: z.string().datetime()
})

export const forbiddenServiceErrorResponseSchema = serviceErrorResponseSchema.extend({
  error: serviceErrorResponseSchema.shape.error.extend({
    code: z.literal('forbidden')
  })
})

export const cafeMembershipRoleSchema = z.enum(['owner', 'admin', 'staff'])
export const cafeMembershipStatusSchema = z.enum(['invited', 'active', 'deactivated'])
export const cafeStatusSchema = z.enum(['setup', 'trialing', 'active', 'past_due', 'disabled'])
export const cafeColorSchemeSchema = z.enum([
  'cafepos-house',
  'jade-counter',
  'saffron-ledger',
  'rose-cardamom',
  'coastal-blue',
  'fig-olive',
  'pistachio-cream',
  'charcoal-copper',
  'ink-porcelain'
])
const imageUrlSchema = z.string().trim().max(500).refine(
  (value) =>
    value.length === 0 ||
    value.startsWith('/') ||
    value.startsWith('http://') ||
    value.startsWith('https://'),
  'Use an https://, http://, or app-relative image URL.'
)

export const cafeSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  status: cafeStatusSchema,
  logoUrl: imageUrlSchema.nullable().optional(),
  logoLightUrl: imageUrlSchema.nullable().optional(),
  logoDarkUrl: imageUrlSchema.nullable().optional(),
  lightColorScheme: cafeColorSchemeSchema.optional(),
  darkColorScheme: cafeColorSchemeSchema.optional(),
  planCode: z.string().nullable().optional(),
  planIsActive: z.boolean().nullable().optional(),
  planName: z.string().nullable().optional()
})

export const cafeMembershipSummarySchema = z.object({
  membershipId: z.string().uuid(),
  cafe: cafeSummarySchema,
  role: cafeMembershipRoleSchema,
  status: cafeMembershipStatusSchema
})

export const selectedCafeSummarySchema = cafeSummarySchema.extend({
  membershipId: z.string().uuid(),
  role: cafeMembershipRoleSchema,
  membershipStatus: cafeMembershipStatusSchema
})

export const cafeSettingsSchema = z.object({
  cafeId: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  status: cafeStatusSchema,
  displayName: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  logoUrl: imageUrlSchema.nullable(),
  logoLightUrl: imageUrlSchema.nullable(),
  logoDarkUrl: imageUrlSchema.nullable(),
  lightColorScheme: cafeColorSchemeSchema,
  darkColorScheme: cafeColorSchemeSchema,
  receiptHeader: z.string().nullable(),
  receiptFooter: z.string().nullable(),
  upiId: z.string().nullable(),
  taxPercentage: z.number().min(0).max(100).nullable(),
  serviceChargePercentage: z.number().min(0).max(100).nullable(),
  taxRegistrationLabel: z.string().nullable(),
  taxRegistrationNumber: z.string().nullable(),
  currencyCode: z.string().regex(/^[A-Z]{3}$/),
  timezone: z.string().min(1),
  updatedAt: z.string()
})

export const cafeSettingsResponseSchema = z.object({
  ok: z.literal(true),
  settings: cafeSettingsSchema
})

export const publicReceiptSettingsSchema = z.object({
  name: z.string().min(1),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  logoUrl: imageUrlSchema.nullable().optional(),
  logoLightUrl: imageUrlSchema.nullable().optional(),
  logoDarkUrl: imageUrlSchema.nullable().optional(),
  lightColorScheme: cafeColorSchemeSchema.optional(),
  darkColorScheme: cafeColorSchemeSchema.optional(),
  receiptHeader: z.string().nullable(),
  receiptFooter: z.string().nullable(),
  upiId: z.string().nullable(),
  taxPercentage: z.number().min(0).max(100).nullable(),
  serviceChargePercentage: z.number().min(0).max(100).nullable(),
  taxRegistrationLabel: z.string().nullable(),
  taxRegistrationNumber: z.string().nullable()
})

export const cafeAccountUsageMetricSchema = z.object({
  blockAt: z.number().int().positive().nullable().optional(),
  enforcement: z.enum(['hard', 'soft']).default('hard'),
  key: z.string().min(1),
  label: z.string().min(1),
  limit: z.number().int().nonnegative().nullable(),
  used: z.number().int().nonnegative()
})

export const cafeAccountFeatureSchema = z.object({
  enabled: z.boolean(),
  key: z.string().min(1),
  label: z.string().min(1),
  source: z.enum(['fallback', 'override', 'plan'])
})

export const cafeOnboardingChecklistItemSchema = z.object({
  completed: z.boolean(),
  key: z.string().min(1),
  label: z.string().min(1),
  supportingText: z.string().min(1)
})

export const cafeOnboardingChecklistSchema = z.object({
  completedCount: z.number().int().nonnegative(),
  items: z.array(cafeOnboardingChecklistItemSchema),
  totalCount: z.number().int().nonnegative()
})

export const cafeAccountSchema = z.object({
  cafeId: z.string().uuid(),
  cafeStatus: cafeStatusSchema,
  currentPeriodEndsAt: z.string().datetime().nullable(),
  currentPeriodStartsAt: z.string().datetime().nullable(),
  features: z.array(cafeAccountFeatureSchema).default([]),
  onboarding: cafeOnboardingChecklistSchema,
  planCode: z.string().nullable(),
  planName: z.string().nullable(),
  subscriptionStartedAt: z.string().datetime().nullable(),
  subscriptionStatus: z.enum(['trialing', 'active', 'past_due', 'disabled']).nullable(),
  trialEndsAt: z.string().datetime().nullable(),
  trialState: z.enum(['active', 'converted', 'expired', 'expiring', 'none']),
  usage: z.array(cafeAccountUsageMetricSchema)
})

export const cafeAccountResponseSchema = z.object({
  ok: z.literal(true),
  account: cafeAccountSchema
})

const optionalPercentageSchema = z.preprocess(
  (value) => (value === undefined || value === '' ? null : value),
  z.coerce.number().min(0).max(100).nullable()
)

export const updateCafeSettingsRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  displayName: z.string().trim().max(120).nullable(),
  address: z.string().trim().max(500).nullable(),
  phone: z.string().trim().max(40).nullable(),
  logoUrl: imageUrlSchema.nullable(),
  logoLightUrl: imageUrlSchema.nullable(),
  logoDarkUrl: imageUrlSchema.nullable(),
  lightColorScheme: cafeColorSchemeSchema,
  darkColorScheme: cafeColorSchemeSchema,
  receiptHeader: z.string().trim().max(240).nullable(),
  receiptFooter: z.string().trim().max(500).nullable(),
  upiId: z.string().trim().max(120).nullable(),
  taxPercentage: optionalPercentageSchema,
  serviceChargePercentage: optionalPercentageSchema,
  taxRegistrationLabel: z.string().trim().max(80).nullable(),
  taxRegistrationNumber: z.string().trim().max(80).nullable(),
  currencyCode: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  timezone: z.string().trim().min(1).max(80)
})

export const adminMenuCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const adminMenuCategoriesResponseSchema = z.object({
  ok: z.literal(true),
  categories: z.array(adminMenuCategorySchema)
})

export const menuCategoryMutationResponseSchema = z.object({
  ok: z.literal(true),
  category: adminMenuCategorySchema
})

export const menuCategoryRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sortOrder: z.number().int().min(0).max(100000)
})

export const menuCategoryStatusRequestSchema = z.object({
  isActive: z.boolean()
})

export const menuCategoryOrderRequestSchema = z.object({
  categoryIds: z.array(z.string().trim().min(1).max(120)).min(1).max(500)
})

export const menuItemDietTypeSchema = z.enum(['veg', 'egg', 'non-veg'])

export const adminMenuItemSchema = z.object({
  id: z.string().min(1),
  categoryId: z.string().min(1),
  categoryName: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable(),
  dietType: menuItemDietTypeSchema.nullable(),
  imageUrl: imageUrlSchema.nullable(),
  priceCents: z.number().int().nonnegative(),
  halfPriceCents: z.number().int().nonnegative().nullable(),
  fullPriceCents: z.number().int().nonnegative().nullable(),
  sortOrder: z.number().int(),
  isAvailable: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const adminMenuItemsResponseSchema = z.object({
  ok: z.literal(true),
  items: z.array(adminMenuItemSchema)
})

export const menuItemMutationResponseSchema = z.object({
  ok: z.literal(true),
  item: adminMenuItemSchema
})

export const menuItemRequestSchema = z.object({
  categoryId: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).nullable(),
  dietType: menuItemDietTypeSchema.nullable(),
  imageUrl: imageUrlSchema.nullable(),
  priceCents: z.number().int().nonnegative().max(10000000),
  halfPriceCents: z.number().int().nonnegative().max(10000000).nullable(),
  fullPriceCents: z.number().int().nonnegative().max(10000000).nullable(),
  sortOrder: z.number().int().min(0).max(100000),
  isAvailable: z.boolean()
})

export const menuItemAvailabilityRequestSchema = z.object({
  isAvailable: z.boolean()
})

export const menuItemOrderRequestSchema = z.object({
  itemIds: z.array(z.string().trim().min(1).max(120)).min(1).max(500),
  newCategory: z
    .object({
      itemId: z.string().trim().min(1).max(120),
      categoryId: z.string().trim().min(1).max(120)
    })
    .optional()
})

export const adminTableSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  isActive: z.boolean(),
  qrCode: z.string().nullable(),
  createdAt: z.string()
})

export const adminTablesResponseSchema = z.object({
  ok: z.literal(true),
  tables: z.array(adminTableSchema)
})

export const tableMutationResponseSchema = z.object({
  ok: z.literal(true),
  table: adminTableSchema
})

export const tableRequestSchema = z.object({
  label: z.string().trim().min(1).max(120),
  qrCode: z.string().trim().toLowerCase().min(1).max(64)
    .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/, 'Use letters, digits, and hyphens; start and end with a letter or digit.')
    .nullable().optional()
})

export const tableResolutionResponseSchema = z.object({
  ok: z.literal(true),
  table: z.object({ id: z.string().min(1), label: z.string(), isActive: z.boolean() })
})

export const tableStatusRequestSchema = z.object({
  isActive: z.boolean()
})

export const adminStaffMemberSchema = z.object({
  membershipId: z.string().uuid(),
  userId: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string().nullable(),
  role: cafeMembershipRoleSchema,
  status: cafeMembershipStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string()
})

export const adminStaffMembersResponseSchema = z.object({
  ok: z.literal(true),
  staff: z.array(adminStaffMemberSchema)
})

export const staffMembershipMutationResponseSchema = z.object({
  ok: z.literal(true),
  staffMember: adminStaffMemberSchema
})

export const staffInviteRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  role: z.enum(['owner', 'admin', 'staff'])
})

export const staffCreateRequestSchema = staffInviteRequestSchema.extend({
  displayName: z.string().trim().max(120).nullable(),
  password: z.string().min(8).max(256)
})

export const staffRoleRequestSchema = z.object({
  role: z.enum(['owner', 'admin', 'staff'])
})

export const staffStatusRequestSchema = z.object({
  status: z.enum(['active', 'deactivated'])
})

export const adminAuthContextSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  profile: z.object({
    user_id: z.string().uuid(),
    display_name: z.string().nullable(),
    avatar_url: z.string().nullable(),
    created_at: z.string()
  }),
  memberships: z.array(cafeMembershipSummarySchema).optional(),
  activeCafe: selectedCafeSummarySchema.nullable().optional()
})

export const authenticatedCafeContextResponseSchema = z.object({
  ok: z.literal(true),
  auth: adminAuthContextSchema,
  cafe: selectedCafeSummarySchema
})

export const adminLoginRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(8).max(256)
})

export const adminProfileUpdateRequestSchema = z.object({
  displayName: z.string().trim().max(120).nullable(),
  email: z.string().trim().toLowerCase().email().max(320),
  avatarUrl: z.string().trim().max(500).nullable(),
  currentPassword: z.string().max(256).nullable(),
  newPassword: z.string().min(8).max(256).nullable()
}).superRefine((value, context) => {
  const hasProtectedChange = Boolean(value.newPassword)

  if (hasProtectedChange && !value.currentPassword) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Enter your current password to change password.',
      path: ['currentPassword']
    })
  }
})

export const adminTokenPairSchema = z.object({
  accessToken: z.string().min(32),
  refreshToken: z.string().min(32)
})

export const adminLoginResponseSchema = z.object({
  ok: z.literal(true),
  auth: adminAuthContextSchema,
  session: adminTokenPairSchema
})

export const adminProfileUpdateResponseSchema = z.object({
  ok: z.literal(true),
  auth: adminAuthContextSchema
})

export const adminVerifySessionRequestSchema = adminTokenPairSchema

export const adminVerifySessionResponseSchema = z.object({
  ok: z.literal(true),
  auth: adminAuthContextSchema
})

export const adminRefreshSessionRequestSchema = z.object({
  refreshToken: z.string().min(32)
})

export const adminRefreshSessionResponseSchema = adminLoginResponseSchema

export const adminLogoutRequestSchema = z.object({
  accessToken: z.string().min(32).optional(),
  refreshToken: z.string().min(32).optional()
})

export const adminLogoutResponseSchema = z.object({
  ok: z.literal(true)
})

export const tableOrderIdentitySchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^\d{10}$/)
})

export const requestedTableOrderItemSchema = z.object({
  itemId: z.string().trim().min(1).max(120),
  quantity: z.number().int().positive().max(99),
  portion: z.enum(['half', 'full']).nullable()
})

export const createOrRefreshTableSessionRequestSchema = z.object({
  currentSessionId: z.string().uuid().optional(),
  orderIdentity: tableOrderIdentitySchema,
  providedPin: z.string().regex(/^\d{4}$/).optional()
})

export const createOrRefreshTableSessionResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    sessionId: z.string().uuid(),
    outcome: z.enum(['created', 'refreshed_current', 'verified_existing'])
  }),
  z.object({
    ok: z.literal(false),
    message: z.string()
  })
])

export const restoreTableSessionRequestSchema = z.object({
  sessionId: z.string().uuid()
})

export const restoreTableSessionResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    session: z.object({
      id: z.string().uuid(),
      guest_name: z.string(),
      guest_phone: z.string().nullable()
    })
  }),
  serviceErrorResponseSchema.extend({
    ok: z.literal(false)
  })
])

export const createTableServiceRequestSchema = z.object({
  currentSessionId: z.string().uuid().optional(),
  requestType: z.enum(['payment', 'assistance']),
  note: z.string().trim().max(500)
})

export const createTableServiceRequestResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true)
  }),
  z.object({
    ok: z.literal(false),
    message: z.string()
  })
])

export const placeTableOrderRequestSchema = z.object({
  currentSessionId: z.string().uuid().optional(),
  storedIdentity: tableOrderIdentitySchema.nullable(),
  requestedItems: z.array(requestedTableOrderItemSchema).min(1).max(100),
  note: z.string().trim().max(500),
  tableId: z.string().trim().min(1).max(80)
})

export const placeTableOrderResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    orderId: z.string().uuid(),
    orderIdentity: tableOrderIdentitySchema
  }),
  z.object({
    ok: z.literal(false),
    message: z.string()
  })
])

const tableOrderingPageOrderSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  status: z.string(),
  note: z.string().nullable(),
  total_cents: z.number().int(),
  ordered_by_name: z.string(),
  ordered_by_phone: z.string(),
  order_items: z
    .array(
      z.object({
        item_name: z.string(),
        quantity: z.number().int(),
        line_total_cents: z.number().int()
      })
    )
    .nullable()
})

export const tableOrderingPageDataSchema = z.object({
  table: z
    .object({
      id: z.string(),
      label: z.string(),
      is_active: z.boolean()
    })
    .nullable(),
  activeSession: z
    .object({
      id: z.string().uuid(),
      guest_name: z.string(),
      guest_phone: z.string().nullable(),
      last_active_at: z.string(),
      session_pin: z.string(),
      status: z.enum(['active', 'closed'])
    })
    .nullable(),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      sort_order: z.number().int(),
      created_at: z.string()
    })
  ),
  items: z.array(
    z.object({
      id: z.string(),
      category_id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      diet_type: menuItemDietTypeSchema.nullable(),
      image_url: imageUrlSchema.nullable(),
      price_cents: z.number().int(),
      half_price_cents: z.number().int().nullable(),
      full_price_cents: z.number().int().nullable(),
      is_available: z.boolean(),
      sort_order: z.number().int(),
      created_at: z.string(),
      updated_at: z.string()
    })
  ),
  receiptSettings: publicReceiptSettingsSchema.nullable(),
  orders: z.array(tableOrderingPageOrderSchema).nullable(),
  ordersErrorMessage: z.string().nullable(),
  accessibleSessionId: z.string().uuid().nullable(),
  hasError: z.boolean()
})

export const adminOrderItemSchema = z.object({
  id: z.string().uuid(),
  menu_item_id: z.string().nullable(),
  item_name: z.string(),
  portion: z.enum(['half', 'full']).nullable(),
  quantity: z.number().int(),
  unit_price_cents: z.number().int(),
  line_total_cents: z.number().int()
})

export const adminOrderSchema = z.object({
  id: z.string().uuid(),
  table_id: z.string().nullable(),
  out_check_id: z.string().uuid().nullable(),
  created_at: z.string(),
  status: z.enum(['placed', 'preparing', 'served', 'cancelled']),
  note: z.string().nullable(),
  total_cents: z.number().int(),
  session_id: z.string().uuid().nullable(),
  guest_name: z.string().nullable(),
  ordered_by_name: z.string(),
  ordered_by_phone: z.string(),
  items: z.array(adminOrderItemSchema)
})

export const adminTabAccountSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  phone: z.string(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string()
})

export const adminTabPaymentSchema = z.object({
  id: z.string().uuid(),
  tab_account_id: z.string().uuid(),
  amount_cents: z.number().int(),
  created_at: z.string()
})

export const adminTabChargeSchema = z.object({
  id: z.string().uuid(),
  tab_account_id: z.string().uuid(),
  source_type: z.enum(['table_session', 'out_check']),
  table_session_id: z.string().uuid().nullable(),
  out_check_id: z.string().uuid().nullable(),
  amount_cents: z.number().int(),
  order_count: z.number().int(),
  created_at: z.string(),
  source_label: z.string()
})

export const adminTabSummarySchema = adminTabAccountSchema.extend({
  due_cents: z.number().int(),
  total_orders: z.number().int(),
  charge_cents: z.number().int(),
  payment_cents: z.number().int(),
  last_payment_cents: z.number().int().nullable(),
  last_payment_at: z.string().nullable()
})

export const adminTabsDataSchema = z.object({
  generatedAt: z.string(),
  tabs: z.array(adminTabSummarySchema)
})

export const adminTabDetailDataSchema = z.object({
  generatedAt: z.string(),
  tab: adminTabSummarySchema,
  charges: z.array(adminTabChargeSchema),
  payments: z.array(adminTabPaymentSchema)
})

export const createTabRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^\d{10}$/)
})

export const createTabResponseSchema = z.object({
  ok: z.literal(true),
  tab: adminTabAccountSchema
})

export const addTabPaymentRequestSchema = z.object({
  amountCents: z.number().int().positive()
})

export const addTabPaymentResponseSchema = z.object({
  ok: z.literal(true),
  payment: adminTabPaymentSchema
})

export const transferToTabRequestSchema = z.object({
  tabAccountId: z.string().uuid()
})

export const mutationOkResponseSchema = z.object({
  ok: z.literal(true)
})

export const outCheckReceiptResponseSchema = z.object({
  ok: z.literal(true),
  guestName: z.string(),
  orders: z.array(adminOrderSchema)
})

export const liveTicketResponseSchema = z.object({
  ok: z.literal(true),
  ticket: z.string().min(24),
  expiresAt: z.string().datetime()
})

export const liveEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('admin.overview.changed'),
    changedAt: z.string().datetime(),
    cafeId: z.string().uuid().optional(),
    reason: z.string().min(1)
  }),
  z.object({
    type: z.literal('admin.auth.invalid'),
    changedAt: z.string().datetime()
  }),
  z.object({
    type: z.literal('table.orders.changed'),
    changedAt: z.string().datetime(),
    cafeId: z.string().uuid().optional(),
    tableId: z.string().min(1),
    sessionId: z.string().uuid().nullable()
  }),
  z.object({
    type: z.literal('table.session.changed'),
    changedAt: z.string().datetime(),
    cafeId: z.string().uuid().optional(),
    tableId: z.string().min(1),
    sessionId: z.string().uuid().nullable()
  }),
  z.object({
    type: z.literal('ping'),
    changedAt: z.string().datetime()
  }),
  z.object({
    type: z.literal('pong'),
    changedAt: z.string().datetime()
  })
])

export type ServiceErrorCode = z.infer<typeof serviceErrorCodeSchema>
export type ServiceErrorResponse = z.infer<typeof serviceErrorResponseSchema>
export type HealthResponse = z.infer<typeof healthResponseSchema>
export type ReadinessResponse = z.infer<typeof readinessResponseSchema>
export type AdminAuthContext = z.infer<typeof adminAuthContextSchema>
export type AdminMenuCategory = z.infer<typeof adminMenuCategorySchema>
export type AdminMenuCategoriesResponse = z.infer<typeof adminMenuCategoriesResponseSchema>
export type AuthenticatedCafeContextResponse = z.infer<
  typeof authenticatedCafeContextResponseSchema
>
export type AdminMenuItem = z.infer<typeof adminMenuItemSchema>
export type AdminMenuItemsResponse = z.infer<typeof adminMenuItemsResponseSchema>
export type AdminTable = z.infer<typeof adminTableSchema>
export type AdminTablesResponse = z.infer<typeof adminTablesResponseSchema>
export type AdminStaffMember = z.infer<typeof adminStaffMemberSchema>
export type AdminStaffMembersResponse = z.infer<typeof adminStaffMembersResponseSchema>
export type CafeMembershipRole = z.infer<typeof cafeMembershipRoleSchema>
export type CafeMembershipStatus = z.infer<typeof cafeMembershipStatusSchema>
export type CafeColorScheme = z.infer<typeof cafeColorSchemeSchema>
export type CafeMembershipSummary = z.infer<typeof cafeMembershipSummarySchema>
export type CafeSettings = z.infer<typeof cafeSettingsSchema>
export type CafeAccount = z.infer<typeof cafeAccountSchema>
export type CafeAccountFeature = z.infer<typeof cafeAccountFeatureSchema>
export type CafeOnboardingChecklist = z.infer<typeof cafeOnboardingChecklistSchema>
export type CafeOnboardingChecklistItem = z.infer<typeof cafeOnboardingChecklistItemSchema>
export type CafeAccountResponse = z.infer<typeof cafeAccountResponseSchema>
export type CafeAccountUsageMetric = z.infer<typeof cafeAccountUsageMetricSchema>
export type CafeSettingsResponse = z.infer<typeof cafeSettingsResponseSchema>
export type CafeStatus = z.infer<typeof cafeStatusSchema>
export type CafeSummary = z.infer<typeof cafeSummarySchema>
export type ForbiddenServiceErrorResponse = z.infer<typeof forbiddenServiceErrorResponseSchema>
export type PublicReceiptSettings = z.infer<typeof publicReceiptSettingsSchema>
export type SelectedCafeSummary = z.infer<typeof selectedCafeSummarySchema>
export type AdminLoginRequest = z.infer<typeof adminLoginRequestSchema>
export type AdminLoginResponse = z.infer<typeof adminLoginResponseSchema>
export type AdminProfileUpdateRequest = z.infer<typeof adminProfileUpdateRequestSchema>
export type AdminProfileUpdateResponse = z.infer<typeof adminProfileUpdateResponseSchema>
export type AdminLogoutRequest = z.infer<typeof adminLogoutRequestSchema>
export type AdminLogoutResponse = z.infer<typeof adminLogoutResponseSchema>
export type AdminRefreshSessionRequest = z.infer<typeof adminRefreshSessionRequestSchema>
export type AdminRefreshSessionResponse = z.infer<typeof adminRefreshSessionResponseSchema>
export type AdminTokenPair = z.infer<typeof adminTokenPairSchema>
export type AdminVerifySessionRequest = z.infer<typeof adminVerifySessionRequestSchema>
export type AdminVerifySessionResponse = z.infer<typeof adminVerifySessionResponseSchema>
export type CreateOrRefreshTableSessionRequest = z.infer<
  typeof createOrRefreshTableSessionRequestSchema
>
export type CreateOrRefreshTableSessionResponse = z.infer<
  typeof createOrRefreshTableSessionResponseSchema
>
export type CreateTableServiceRequest = z.infer<typeof createTableServiceRequestSchema>
export type CreateTableServiceRequestResponse = z.infer<
  typeof createTableServiceRequestResponseSchema
>
export type PlaceTableOrderRequest = z.infer<typeof placeTableOrderRequestSchema>
export type PlaceTableOrderResponse = z.infer<typeof placeTableOrderResponseSchema>
export type RequestedTableOrderItem = z.infer<typeof requestedTableOrderItemSchema>
export type RestoreTableSessionRequest = z.infer<typeof restoreTableSessionRequestSchema>
export type RestoreTableSessionResponse = z.infer<typeof restoreTableSessionResponseSchema>
export type TableOrderIdentity = z.infer<typeof tableOrderIdentitySchema>
export type TableOrderingPageData = z.infer<typeof tableOrderingPageDataSchema>
export type AddTabPaymentRequest = z.infer<typeof addTabPaymentRequestSchema>
export type AddTabPaymentResponse = z.infer<typeof addTabPaymentResponseSchema>
export type AdminOrder = z.infer<typeof adminOrderSchema>
export type AdminOrderItem = z.infer<typeof adminOrderItemSchema>
export type AdminTabAccount = z.infer<typeof adminTabAccountSchema>
export type AdminTabCharge = z.infer<typeof adminTabChargeSchema>
export type AdminTabDetailData = z.infer<typeof adminTabDetailDataSchema>
export type AdminTabPayment = z.infer<typeof adminTabPaymentSchema>
export type AdminTabsData = z.infer<typeof adminTabsDataSchema>
export type AdminTabSummary = z.infer<typeof adminTabSummarySchema>
export type CreateTabRequest = z.infer<typeof createTabRequestSchema>
export type CreateTabResponse = z.infer<typeof createTabResponseSchema>
export type MutationOkResponse = z.infer<typeof mutationOkResponseSchema>
export type MenuCategoryMutationResponse = z.infer<typeof menuCategoryMutationResponseSchema>
export type MenuCategoryRequest = z.infer<typeof menuCategoryRequestSchema>
export type MenuCategoryStatusRequest = z.infer<typeof menuCategoryStatusRequestSchema>
export type MenuCategoryOrderRequest = z.infer<typeof menuCategoryOrderRequestSchema>
export type MenuItemAvailabilityRequest = z.infer<typeof menuItemAvailabilityRequestSchema>
export type MenuItemOrderRequest = z.infer<typeof menuItemOrderRequestSchema>
export type MenuItemMutationResponse = z.infer<typeof menuItemMutationResponseSchema>
export type MenuItemRequest = z.infer<typeof menuItemRequestSchema>
export type OutCheckReceiptResponse = z.infer<typeof outCheckReceiptResponseSchema>
export type TableMutationResponse = z.infer<typeof tableMutationResponseSchema>
export type TableRequest = z.infer<typeof tableRequestSchema>
export type TableStatusRequest = z.infer<typeof tableStatusRequestSchema>
export type StaffInviteRequest = z.infer<typeof staffInviteRequestSchema>
export type StaffCreateRequest = z.infer<typeof staffCreateRequestSchema>
export type StaffMembershipMutationResponse = z.infer<typeof staffMembershipMutationResponseSchema>
export type StaffRoleRequest = z.infer<typeof staffRoleRequestSchema>
export type StaffStatusRequest = z.infer<typeof staffStatusRequestSchema>
export type TransferToTabRequest = z.infer<typeof transferToTabRequestSchema>
export type UpdateCafeSettingsRequest = z.infer<typeof updateCafeSettingsRequestSchema>
export type LiveEvent = z.infer<typeof liveEventSchema>
export type LiveTicketResponse = z.infer<typeof liveTicketResponseSchema>

export const globalTableQrResponseSchema = z.object({
  ok: z.literal(true), cafeSlug: z.string().min(1), tableId: z.string().min(1), isActive: z.boolean()
})

export const tableQrMappingRequestSchema = z.object({ token: z.string().uuid().transform(value => value.toLowerCase()) })
export const tableQrMappingsResponseSchema = z.object({
  ok: z.literal(true), mappings: z.array(z.object({ token: z.string().uuid(), qrPath: z.string() }))
})

export const publicMenuResponseSchema = z.object({
  ok: z.literal(true),
  cafe: z.object({ name: z.string(), logoUrl: imageUrlSchema.nullable(), logoLightUrl: imageUrlSchema.nullable(), logoDarkUrl: imageUrlSchema.nullable(), lightColorScheme: cafeColorSchemeSchema.nullable(), darkColorScheme: cafeColorSchemeSchema.nullable() }),
  categories: z.array(z.object({ id: z.string(), name: z.string(), sort_order: z.number().int() })),
  items: z.array(z.object({
    id: z.string(), category_id: z.string(), name: z.string(), description: z.string().nullable(),
    diet_type: menuItemDietTypeSchema.nullable(), image_url: imageUrlSchema.nullable(), price_cents: z.number().int(),
    half_price_cents: z.number().int().nullable(), full_price_cents: z.number().int().nullable(), sort_order: z.number().int()
  }))
})
export type PublicMenuResponse = z.infer<typeof publicMenuResponseSchema>
