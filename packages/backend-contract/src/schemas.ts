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

export const adminRoleSchema = z.enum(['staff', 'admin'])
export const cafeMembershipRoleSchema = z.enum(['owner', 'admin', 'staff'])
export const cafeMembershipStatusSchema = z.enum(['invited', 'active', 'deactivated'])
export const cafeStatusSchema = z.enum(['setup', 'trialing', 'active', 'past_due', 'disabled'])

export const cafeSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  status: cafeStatusSchema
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

export const adminAuthContextSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  profile: z.object({
    user_id: z.string().uuid(),
    role: adminRoleSchema,
    display_name: z.string().nullable(),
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

export const adminTokenPairSchema = z.object({
  accessToken: z.string().min(32),
  refreshToken: z.string().min(32)
})

export const adminLoginResponseSchema = z.object({
  ok: z.literal(true),
  auth: adminAuthContextSchema,
  session: adminTokenPairSchema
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
      price_cents: z.number().int(),
      half_price_cents: z.number().int().nullable(),
      full_price_cents: z.number().int().nullable(),
      is_available: z.boolean(),
      sort_order: z.number().int(),
      created_at: z.string(),
      updated_at: z.string()
    })
  ),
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
export type AuthenticatedCafeContextResponse = z.infer<
  typeof authenticatedCafeContextResponseSchema
>
export type CafeMembershipRole = z.infer<typeof cafeMembershipRoleSchema>
export type CafeMembershipStatus = z.infer<typeof cafeMembershipStatusSchema>
export type CafeMembershipSummary = z.infer<typeof cafeMembershipSummarySchema>
export type CafeStatus = z.infer<typeof cafeStatusSchema>
export type CafeSummary = z.infer<typeof cafeSummarySchema>
export type ForbiddenServiceErrorResponse = z.infer<typeof forbiddenServiceErrorResponseSchema>
export type SelectedCafeSummary = z.infer<typeof selectedCafeSummarySchema>
export type AdminLoginRequest = z.infer<typeof adminLoginRequestSchema>
export type AdminLoginResponse = z.infer<typeof adminLoginResponseSchema>
export type AdminLogoutRequest = z.infer<typeof adminLogoutRequestSchema>
export type AdminLogoutResponse = z.infer<typeof adminLogoutResponseSchema>
export type AdminRefreshSessionRequest = z.infer<typeof adminRefreshSessionRequestSchema>
export type AdminRefreshSessionResponse = z.infer<typeof adminRefreshSessionResponseSchema>
export type AdminRole = z.infer<typeof adminRoleSchema>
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
export type OutCheckReceiptResponse = z.infer<typeof outCheckReceiptResponseSchema>
export type TransferToTabRequest = z.infer<typeof transferToTabRequestSchema>
export type LiveEvent = z.infer<typeof liveEventSchema>
export type LiveTicketResponse = z.infer<typeof liveTicketResponseSchema>
