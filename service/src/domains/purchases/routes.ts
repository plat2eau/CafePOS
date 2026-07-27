import type { FastifyInstance } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { registerPurchaseWorkflowRoutes } from './purchase-routes.js'
import { registerVendorItemRoutes } from './vendor-item-routes.js'

type PurchasesRoutesOptions = {
  database: Database
}

export async function registerPurchasesRoutes(
  app: FastifyInstance,
  options: PurchasesRoutesOptions
): Promise<void> {
  await registerVendorItemRoutes(app, options)
  await registerPurchaseWorkflowRoutes(app, options)
}
