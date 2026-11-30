import Fastify, { type FastifyInstance } from 'fastify'
import type { Kysely } from 'kysely'

import type { Database } from './drivers/postgres/schema.js'
import { healthRoutes } from './modules/health/handlers/health.routes.js'
import { createHealthRepository } from './modules/health/repository/postgres/health.repository.js'
import { createCheckHealth } from './modules/health/usecase/check-health.usecase.js'

export const buildApp = async (db: Kysely<Database>): Promise<FastifyInstance> => {
  const app = Fastify({ logger: true })
  const checkHealth = createCheckHealth(createHealthRepository(db))

  app.addHook('onClose', async () => {
    await db.destroy()
  })

  await app.register(healthRoutes, { checkHealth, prefix: '/api/v1' })
  return app
}
