import type { FastifyInstance } from 'fastify'

interface HealthRoutesOptions {
  checkHealth: () => Promise<void>
}

export const healthRoutes = async (
  app: FastifyInstance,
  options: HealthRoutesOptions,
): Promise<void> => {
  app.get('/health', async (request, reply) => {
    try {
      await options.checkHealth()
      return { status: 'ok' }
    } catch (error) {
      request.log.error(error)
      return reply.code(503).send({ status: 'unavailable' })
    }
  })
}
