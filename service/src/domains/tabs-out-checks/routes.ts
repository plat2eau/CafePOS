import type { FastifyInstance } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { registerOutCheckRoutes } from './out-check-routes.js'
import { registerTabRoutes } from './tab-routes.js'

type TabsOutChecksRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerTabsOutChecksRoutes(
  app: FastifyInstance,
  options: TabsOutChecksRoutesOptions
): Promise<void> {
  await registerTabRoutes(app, options)
  await registerOutCheckRoutes(app, options)
}
