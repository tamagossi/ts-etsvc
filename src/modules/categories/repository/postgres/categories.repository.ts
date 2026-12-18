import { sql, type Kysely, type Selectable } from 'kysely'

import { mapPgError } from '../../../../drivers/postgres/pg-error.js'
import type { CategoriesTable, Database } from '../../../../drivers/postgres/schema.js'
import type { Category } from '../../model/category.model.js'
import type {
  CategoriesRepository,
  DeleteOutcome,
} from '../../usecase/interfaces/categories-repository.interface.js'

type CategoryRow = Selectable<CategoriesTable>

const toCategory = (row: CategoryRow): Category => ({
  createdAt: row.created_at,
  id: row.id,
  kind: row.kind,
  name: row.name,
  updatedAt: row.updated_at,
})

export const createCategoriesRepository = (db: Kysely<Database>): CategoriesRepository => ({
  findActive: async (userId, id) => {
    const row = await db
      .selectFrom('categories')
      .selectAll()
      .where('user_id', '=', userId)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst()

    return row ? toCategory(row) : undefined
  },

  insert: async (input) => {
    try {
      const row = await db
        .insertInto('categories')
        .values({ kind: input.kind, name: input.name, user_id: input.userId })
        .returningAll()
        .executeTakeFirstOrThrow()

      return toCategory(row)
    } catch (error) {
      throw mapPgError(error)
    }
  },

  listActive: async (userId, page) => {
    const rows = await db
      .selectFrom('categories')
      .selectAll()
      .where('user_id', '=', userId)
      .where('deleted_at', 'is', null)
      .orderBy('id', 'asc')
      .limit(page.limit)
      .offset(page.offset)
      .execute()

    const counted = await db
      .selectFrom('categories')
      .select(sql<number>`count(*)`.as('total'))
      .where('user_id', '=', userId)
      .where('deleted_at', 'is', null)
      .executeTakeFirstOrThrow()

    return { rows: rows.map(toCategory), total: Number(counted.total) }
  },

  softDelete: async (userId, id): Promise<DeleteOutcome> => {
    const deleted = await db
      .updateTable('categories')
      .set({ deleted_at: sql<Date>`now()` })
      .where('user_id', '=', userId)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .returning('id')
      .executeTakeFirst()

    return deleted ? 'deleted' : 'not_found'
  },

  updateActive: async (userId, id, patch) => {
    try {
      const row = await db
        .updateTable('categories')
        .set({
          ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
          ...(patch.name !== undefined ? { name: patch.name } : {}),
        })
        .where('user_id', '=', userId)
        .where('id', '=', id)
        .where('deleted_at', 'is', null)
        .returningAll()
        .executeTakeFirst()

      return row ? toCategory(row) : undefined
    } catch (error) {
      throw mapPgError(error)
    }
  },
})
