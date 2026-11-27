import Fastify, { type FastifyInstance } from 'fastify'

import { healthRoutes } from './modules/health/handlers/health.routes.js'

export const buildApp = async (): Promise<FastifyInstance> => {
  const app = Fastify({ logger: true })
  await app.register(healthRoutes, { prefix: '/api/v1' })
  return app
}
