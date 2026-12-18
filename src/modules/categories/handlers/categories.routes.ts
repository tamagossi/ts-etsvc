import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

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
    createCategoryHandler(categoriesUsecase),
  )

  app.get<{ Querystring: { limit: number; offset: number } }>(
    '/categories',
    { schema: categorySchemas.list },
    listCategoriesHandler(categoriesUsecase),
  )

  app.get<{ Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.get },
    getCategoryHandler(categoriesUsecase),
  )

  app.patch<{ Body: PatchBody; Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.update },
    updateCategoryHandler(categoriesUsecase),
  )

  app.delete<{ Params: { id: number } }>(
    '/categories/:id',
    { schema: categorySchemas.remove },
    removeCategoryHandler(categoriesUsecase),
  )
}

const createCategoryHandler =
  (categoriesUsecase: CategoriesUsecase) =>
  async (request: FastifyRequest<{ Body: CreateBody }>, reply: FastifyReply) => {
    const category = await categoriesUsecase.create(request.body)

    return reply.code(201).send(toCategoryResponse(category))
  }

const listCategoriesHandler =
  (categoriesUsecase: CategoriesUsecase) =>
  async (request: FastifyRequest<{ Querystring: { limit: number; offset: number } }>) => {
    const { limit, offset } = request.query
    const { rows, total } = await categoriesUsecase.list({ limit, offset })

    return {
      data: rows.map(toCategoryResponse),
      metadata: { limit, offset, total_data: total },
    }
  }

const getCategoryHandler =
  (categoriesUsecase: CategoriesUsecase) =>
  async (request: FastifyRequest<{ Params: { id: number } }>) =>
    toCategoryResponse(await categoriesUsecase.get(request.params.id))

const updateCategoryHandler =
  (categoriesUsecase: CategoriesUsecase) =>
  async (request: FastifyRequest<{ Body: PatchBody; Params: { id: number } }>) =>
    toCategoryResponse(await categoriesUsecase.update(request.params.id, request.body))

const removeCategoryHandler =
  (categoriesUsecase: CategoriesUsecase) =>
  async (request: FastifyRequest<{ Params: { id: number } }>, reply: FastifyReply) => {
    await categoriesUsecase.remove(request.params.id)

    return reply.code(204).send()
  }
