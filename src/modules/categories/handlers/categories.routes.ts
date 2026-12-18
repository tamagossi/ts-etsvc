import type { FastifyInstance } from 'fastify'

import type { CategoriesUsecase } from '../usecase/categories.usecase.js'
import { categorySchemas, toCategoryResponse } from '../utils/category.dto.js'

interface CategoriesRoutesOptions {
  categoriesUsecase: CategoriesUsecase
}

interface CreateBody {
  kind: 'expense' | 'income'
  name: string
}

interface PatchBody {
  kind?: 'expense' | 'income'
  name?: string
}

export const categoriesRoutes = async (
  app: FastifyInstance,
  options: CategoriesRoutesOptions,
): Promise<void> => {
  const { categoriesUsecase } = options

  app.post<{ Body: CreateBody }>(
    '/categories',
    { schema: categorySchemas.create },
    async (request, reply) => {
      const category = await categoriesUsecase.create(request.body)

      return reply.code(201).send(toCategoryResponse(category))
    },
  )

  app.get<{ Querystring: { limit: number; offset: number } }>(
    '/categories',
    { schema: categorySchemas.list },
    async (request) => {
      const { limit, offset } = request.query
      const { rows, total } = await categoriesUsecase.list({ limit, offset })

      return {
        data: rows.map(toCategoryResponse),
        metadata: { limit, offset, total_data: total },
      }
    },
  )

  app.get<{ Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.get },
    async (request) => toCategoryResponse(await categoriesUsecase.get(request.params.id)),
  )

  app.patch<{ Body: PatchBody; Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.update },
    async (request) =>
      toCategoryResponse(await categoriesUsecase.update(request.params.id, request.body)),
  )

  app.delete<{ Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.remove },
    async (request, reply) => {
      await categoriesUsecase.remove(request.params.id)

      return reply.code(204).send()
    },
  )
}
