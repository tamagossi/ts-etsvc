import { AppError, notFound } from '../../../shared/errors/app-error.js'
import type { Category, CategoryKind } from '../model/category.model.js'
import type {
  CategoriesRepository,
  CategoryPatch,
} from './interfaces/categories-repository.interface.js'

export interface CreateCategoryInput {
  kind: CategoryKind
  name: string
}

export interface CategoriesUsecaseDeps {
  ownerId: number
  repository: CategoriesRepository
}

export const createCategoriesUsecase = ({ ownerId, repository }: CategoriesUsecaseDeps) => {
  const getOrThrow = async (id: number): Promise<Category> => {
    const category = await repository.findActive(ownerId, id)
    if (!category) throw notFound('Category not found.')

    return category
  }

  return {
    create: async (input: CreateCategoryInput): Promise<Category> =>
      repository.insert({ kind: input.kind, name: input.name.trim(), userId: ownerId }),

    get: getOrThrow,

    list: async ({
      limit,
      offset,
    }: {
      limit: number
      offset: number
    }): Promise<{ rows: Category[]; total: number }> =>
      repository.listActive(ownerId, { limit, offset }),

    remove: async (id: number): Promise<void> => {
      const outcome = await repository.softDelete(ownerId, id)
      if (outcome === 'not_found') throw notFound('Category not found.')
    },

    update: async (id: number, patch: CategoryPatch): Promise<Category> => {
      // Unknown fields are dropped before this point, so an empty patch can still arrive.
      const changes = {
        ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      }
      if (Object.keys(changes).length === 0) {
        throw new AppError(400, 'validation_failed', 'Send at least one of name or kind.')
      }

      await getOrThrow(id)
      const updated = await repository.updateActive(ownerId, id, changes)
      if (!updated) throw notFound('Category not found.')

      return updated
    },
  }
}

export type CategoriesUsecase = ReturnType<typeof createCategoriesUsecase>
