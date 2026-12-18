import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { Kysely } from 'kysely'

import type { Database } from './drivers/postgres/schema.js'
import { accountsRoutes } from './modules/accounts/handlers/accounts.routes.js'
import { createAccountsRepository } from './modules/accounts/repository/postgres/accounts.repository.js'
import { createAccountsUsecase } from './modules/accounts/usecase/accounts.usecase.js'
import { categoriesRoutes } from './modules/categories/handlers/categories.routes.js'
import { createCategoriesRepository } from './modules/categories/repository/postgres/categories.repository.js'
import { createCategoriesUsecase } from './modules/categories/usecase/categories.usecase.js'
import { healthRoutes } from './modules/health/handlers/health.routes.js'
import { createHealthRepository } from './modules/health/repository/postgres/health.repository.js'
import { createCheckHealth } from './modules/health/usecase/check-health.usecase.js'
import { createUsersRepository } from './modules/users/repository/postgres/users.repository.js'
import { AppError } from './shared/errors/app-error.js'
import { toProblem } from './shared/errors/problem.js'

export const buildApp = async (db: Kysely<Database>): Promise<FastifyInstance> => {
  // Unknown fields are an error, not silently dropped (Fastify's default strips them).
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } }, logger: true })
  const checkHealth = createCheckHealth(createHealthRepository(db))

  // Until auth exists, every request acts as the single seeded user.
  const ownerId = await createUsersRepository(db).findSeededUserId()

  app.addHook('onClose', async () => {
    await db.destroy()
  })

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return reply
        .code(error.status)
        .type('application/problem+json')
        .send(
          toProblem({
            code: error.code,
            detail: error.message,
            instance: request.url,
            status: error.status,
          }),
        )
    }

    // Fastify's own validation errors (bad body, query or params shape).
    if (error.validation) {
      return reply
        .code(400)
        .type('application/problem+json')
        .send(
          toProblem({
            code: 'validation_failed',
            detail: 'The request does not match the expected shape.',
            errors: error.validation.map((item) => ({
              message: item.message ?? 'invalid value',
              path:
                item.instancePath ||
                (item.params?.additionalProperty ? `/${item.params.additionalProperty}` : '') ||
                (item.params?.missingProperty ? `/${item.params.missingProperty}` : ''),
            })),
            instance: request.url,
            status: 400,
          }),
        )
    }

    // Unexpected: keep the cause in the log, send nothing internal to the client.
    request.log.error(error)
    return reply
      .code(500)
      .type('application/problem+json')
      .send(
        toProblem({
          code: 'internal_error',
          detail: 'Something went wrong.',
          instance: request.url,
          status: 500,
        }),
      )
  })

  await app.register(healthRoutes, { checkHealth, prefix: '/api/v1' })

  await app.register(accountsRoutes, {
    accountsUsecase: createAccountsUsecase({ ownerId, repository: createAccountsRepository(db) }),
    prefix: '/api/v1',
  })

  await app.register(categoriesRoutes, {
    categoriesUsecase: createCategoriesUsecase({
      ownerId,
      repository: createCategoriesRepository(db),
    }),
    prefix: '/api/v1',
  })

  return app
}
