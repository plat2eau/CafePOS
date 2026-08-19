import type { FastifyInstance } from 'fastify'

import { createRequireAdmin, createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { createRequireCafeFeature } from '../entitlements/features.js'
import { exportOrdersCsv, exportPurchasesCsv, exportTabsCsv } from './exports-repository.js'
import { getAdminDashboard, getSchemaReadinessReport } from './repository.js'
import { getDailySalesReport, getItemSalesReport } from './reports-repository.js'

type AdminReportingRoutesOptions = {
  database: Database
}

export async function registerAdminReportingRoutes(
  app: FastifyInstance,
  options: AdminReportingRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCsvExports = createRequireCafeFeature(options.database, 'csvExports')

  app.get('/admin/dashboard', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as {
      from?: string
      timezone?: string
      to?: string
    }

    return getAdminDashboard(options.database.pool, request.cafe!, {
      fromTimestamp: query.from,
      toTimestamp: query.to,
      timezone: query.timezone
    })
  })

  app.get('/admin/reports/daily-sales', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as { date?: string; timezone?: string }

    return getDailySalesReport(options.database.pool, request.cafe!, query)
  })

  app.get('/admin/reports/item-sales', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as { date?: string; timezone?: string }

    return getItemSalesReport(options.database.pool, request.cafe!, query)
  })

  app.get(
    '/admin/exports/orders.csv',
    { preHandler: [requireCafeContext, requireCsvExports] },
    async (request, reply) => {
      const query = request.query as { from?: string; timezone?: string; to?: string }

      reply.header('content-type', 'text/csv; charset=utf-8')
      return exportOrdersCsv(options.database.pool, request.cafe!, {
        fromTimestamp: query.from,
        toTimestamp: query.to,
        timezone: query.timezone
      })
    }
  )

  app.get(
    '/admin/exports/purchases.csv',
    { preHandler: [requireCafeContext, requireCsvExports] },
    async (request, reply) => {
      const query = request.query as { from?: string; timezone?: string; to?: string }

      reply.header('content-type', 'text/csv; charset=utf-8')
      return exportPurchasesCsv(options.database.pool, request.cafe!, {
        fromTimestamp: query.from,
        toTimestamp: query.to,
        timezone: query.timezone
      })
    }
  )

  app.get(
    '/admin/exports/tabs.csv',
    { preHandler: [requireCafeContext, requireCsvExports] },
    async (request, reply) => {
      const query = request.query as { from?: string; timezone?: string; to?: string }

      reply.header('content-type', 'text/csv; charset=utf-8')
      return exportTabsCsv(options.database.pool, request.cafe!, {
        fromTimestamp: query.from,
        toTimestamp: query.to,
        timezone: query.timezone
      })
    }
  )

  app.get('/admin/schema-readiness', { preHandler: requireAdmin }, async () => {
    return getSchemaReadinessReport(options.database.pool)
  })
}
