import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'

import { registerAdminLiveRoutes } from './domains/admin-live/routes.js'
import { registerAdminReportingRoutes } from './domains/admin-reporting/routes.js'
import { registerAuthRoutes } from './domains/auth/routes.js'
import { registerLiveOrderingRoutes } from './domains/live-ordering/routes.js'
import { registerMenuRoutes } from './domains/menu/routes.js'
import { registerPurchasesRoutes } from './domains/purchases/routes.js'
import { registerTabsOutChecksRoutes } from './domains/tabs-out-checks/routes.js'
import type { ServiceConfig } from './infra/config/env.js'
import { registerErrorHandler } from './infra/http/errors.js'
import { createDatabase } from './infra/postgres/pool.js'
import { registerHealthRoutes } from './routes/health.js'

export async function buildApp(config: ServiceConfig) {
  const database = createDatabase(config)
  const app = Fastify({
    bodyLimit: 1024 * 32,
    logger: true,
    requestIdHeader: 'x-request-id'
  })

  app.addHook('onClose', async () => {
    await database.close()
  })

  await app.register(helmet)
  await app.register(cors, {
    origin: config.FRONTEND_ORIGIN,
    credentials: true
  })
  await app.register(rateLimit, {
    global: false
  })

  registerErrorHandler(app)
  await app.register(registerHealthRoutes, { database })
  await app.register(registerAuthRoutes, { database })
  await app.register(registerMenuRoutes, { database })
  await app.register(registerLiveOrderingRoutes, { database })
  await app.register(registerAdminLiveRoutes, { database })
  await app.register(registerTabsOutChecksRoutes, { database })
  await app.register(registerPurchasesRoutes, { database })
  await app.register(registerAdminReportingRoutes, { database })

  return app
}
