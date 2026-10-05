import { registerPublicMenuRoutes } from './domains/menu/public-menu-routes.js'
import { registerTableQrMappingRoutes } from './domains/menu/table-qr-mapping-routes.js'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import fastifySwagger from '@fastify/swagger'
import Fastify from 'fastify'
import path from "node:path"

import { registerAdminLiveRoutes } from './domains/admin-live/routes.js'
import { registerAdminReportingRoutes } from './domains/admin-reporting/routes.js'
import { registerAuditLogRoutes } from './domains/audit-log/routes.js'
import { registerCafeSettingsRoutes } from './domains/cafe-settings/routes.js'
import { registerCafeContextRoutes } from './domains/auth/cafe-context-routes.js'
import { registerAuthRoutes } from './domains/auth/routes.js'
import { registerLiveOrderingRoutes } from './domains/live-ordering/routes.js'
import { registerMediaRoutes } from './domains/media/routes.js'
import { registerItemManagementRoutes } from './domains/menu/item-management-routes.js'
import { registerMenuRoutes } from './domains/menu/routes.js'
import { registerTableManagementRoutes } from './domains/menu/table-management-routes.js'
import { registerPurchasesRoutes } from './domains/purchases/routes.js'
import { registerStaffManagementRoutes } from './domains/staff-management/routes.js'
import { registerSupportConsoleRoutes } from './domains/support-console/routes.js'
import { registerTabsOutChecksRoutes } from './domains/tabs-out-checks/routes.js'
import type { ServiceConfig } from './infra/config/env.js'
import { registerErrorHandler } from './infra/http/errors.js'
import { buildRequestCompletionLog } from './infra/http/request-log-context.js'
import { createErrorMonitor } from './infra/monitoring/error-monitor.js'
import { createDatabase, warmDatabasePool } from './infra/postgres/pool.js'
import { LiveHub } from './live/hub.js'
import { registerLiveRoutes } from './live/routes.js'
import { LiveTicketStore } from './live/tickets.js'
import { registerHealthRoutes } from './routes/health.js'
import fastifySwaggerUi from '@fastify/swagger-ui'

export async function buildApp(config: ServiceConfig) {
  const errorMonitor = createErrorMonitor(config.ERROR_MONITORING_WEBHOOK_URL)
  const liveTickets = new LiveTicketStore()
  const app = Fastify({
    bodyLimit: 1024 * 32,
    logger: true,
    requestIdHeader: 'x-request-id'
  })
  const database = createDatabase(config, app.log)
  const liveHub = new LiveHub({ logger: app.log })

  app.addHook('onClose', async () => {
    liveHub.close()
    await database.close()
  })

  app.addHook('onRequest', async (request, reply) => {
    request.observability = {}
    reply.header('x-request-id', request.id)
  })

  app.addHook('onResponse', async (request, reply) => {
    const bindings = buildRequestCompletionLog(request, reply)

    if (bindings.elapsedMs > 30_000) {
      request.log.warn(bindings, 'Slow request exceeded 30 seconds')
      return
    }

    request.log.debug(bindings, 'Request completed')
  })

  await app.register(helmet)
  await app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 1
    }
  })
  await app.register(websocket)
  await app.register(cors, {
    origin: config.FRONTEND_ORIGIN,
    credentials: true
  })
  await app.register(rateLimit, {
    global: false
  })

  registerErrorHandler(app, { errorMonitor })
  await app.register(registerLiveRoutes, {
    database,
    hub: liveHub,
    tickets: liveTickets
  })
  await app.register(registerHealthRoutes, { database })
  await app.register(registerAuthRoutes, { database })
  await app.register(registerCafeContextRoutes, { database })
  await app.register(registerCafeSettingsRoutes, { database })
  await app.register(registerMediaRoutes, { config, database })
  await app.register(registerMenuRoutes, { database })
  await app.register(registerPublicMenuRoutes, { database })
  await app.register(registerItemManagementRoutes, { database })
  await app.register(registerTableManagementRoutes, { database })
  await app.register(registerTableQrMappingRoutes, { database })
  await app.register(registerStaffManagementRoutes, { database })
  await app.register(registerLiveOrderingRoutes, { database, liveHub })
  await app.register(registerAdminLiveRoutes, { database, liveHub })
  await app.register(registerTabsOutChecksRoutes, { database, liveHub })
  await app.register(registerPurchasesRoutes, { database })
  await app.register(registerAdminReportingRoutes, { database })
  await app.register(registerAuditLogRoutes, { database })
  await app.register(registerSupportConsoleRoutes, { config, database })
  if (process.env.ENABLE_API_DOCS === "true") {
    await app.register(fastifySwagger, {
      mode: "static",
      specification: {
        path: path.resolve(process.cwd(), "docs/service-api-openapi.json"),
        baseDir: path.resolve(process.cwd(), "docs"),
      }
    })

    await app.register(fastifySwaggerUi, {
      routePrefix: "/docs",
      uiConfig: {
        docExpansion: "list",
        deepLinking: true,
      },
    });
  }

  const warmupStartedAt = performance.now()
  await warmDatabasePool(database)
  app.log.debug(
    {
      elapsedMs: Math.round(performance.now() - warmupStartedAt)
    },
    'Database pool warmed'
  )

  return app
}
