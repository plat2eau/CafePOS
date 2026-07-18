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
  app.get('/menu/categories', async (request) =>
    getMenuCategories(options.database.pool, request.id)
  )
  app.get('/menu/items', async (request) => getMenuItems(options.database.pool, request.id))
  app.get('/menu/tables', async (request) => getTables(options.database.pool, request.id))
}
