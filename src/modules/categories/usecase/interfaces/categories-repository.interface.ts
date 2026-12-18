import type { Category, CategoryKind } from '../../model/category.model.js'

export interface NewCategory {
  kind: CategoryKind
  name: string
  userId: number
}

export interface CategoryPatch {
  kind?: CategoryKind
  name?: string
}

export type DeleteOutcome = 'deleted' | 'not_found'

export interface CategoriesRepository {
  findActive(userId: number, id: number): Promise<Category | undefined>
  insert(input: NewCategory): Promise<Category>
  listActive(
    userId: number,
    page: { limit: number; offset: number },
  ): Promise<{ rows: Category[]; total: number }>
  softDelete(userId: number, id: number): Promise<DeleteOutcome>
  updateActive(userId: number, id: number, patch: CategoryPatch): Promise<Category | undefined>
}
