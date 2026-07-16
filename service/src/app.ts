import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import Fastify from 'fastify'

import type { ServiceConfig } from './infra/config/env.js'
import { registerErrorHandler } from './infra/http/errors.js'
import { createDatabase } from './infra/postgres/pool.js'
import { registerHealthRoutes } from './routes/health.js'

export async function buildApp(config: ServiceConfig) {
  const database = createDatabase(config)
  const app = Fastify({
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

  registerErrorHandler(app)
  await app.register(registerHealthRoutes, { database })

  return app
}
