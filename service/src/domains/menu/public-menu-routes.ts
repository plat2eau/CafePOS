import type { FastifyInstance } from 'fastify'
import type { Database } from '../../infra/postgres/pool.js'
import { getPublicMenu } from './public-menu-repository.js'

export async function registerPublicMenuRoutes(app: FastifyInstance, { database }: { database: Database }) {
  app.get('/c/:cafeSlug/menu', async (request, reply) => {
    const { cafeSlug } = request.params as { cafeSlug: string }
    reply.header('Cache-Control','no-store')
    const result = await getPublicMenu(database.pool,cafeSlug)
    return result ?? reply.status(404).send({ error: { code:'not_found', message:'Cafe was not found.', requestId:request.id } })
  })
}
