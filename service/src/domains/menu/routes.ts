import type { FastifyInstance } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { getMenuCategories, getMenuItems, getTables } from './repository.js'

type MenuRoutesOptions = {
  database: Database
}

export async function registerMenuRoutes(
  app: FastifyInstance,
  options: MenuRoutesOptions
): Promise<void> {
  app.get('/menu/categories', async () => getMenuCategories(options.database.pool))
  app.get('/menu/items', async () => getMenuItems(options.database.pool))
  app.get('/menu/tables', async () => getTables(options.database.pool))
}
