import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { AppError } from '../../../shared/errors/app-error.js'
import type { Category } from '../model/category.model.js'
import { createCategoriesUsecase } from './categories.usecase.js'
import type { CategoriesRepository } from './interfaces/categories-repository.interface.js'

const createFakeRepository = (seed: Category[] = []): CategoriesRepository => {
  const rows = [...seed]
  let nextId = rows.length + 1
  return {
    findActive: async (_userId, id) => rows.find((row) => row.id === id),
    insert: async (input) => {
      const now = new Date()
      const category: Category = {
        createdAt: now,
        id: nextId++,
        kind: input.kind,
        name: input.name,
        updatedAt: now,
      }
      rows.push(category)
      return category
    },
    listActive: async (_userId, page) => ({
      rows: rows.slice(page.offset, page.offset + page.limit),
      total: rows.length,
    }),
    softDelete: async (_userId, id) => {
      const index = rows.findIndex((row) => row.id === id)
      if (index === -1) return 'not_found'
      rows.splice(index, 1)
      return 'deleted'
    },
    updateActive: async (_userId, id, patch) => {
      const row = rows.find((item) => item.id === id)
      if (!row) return undefined
      Object.assign(row, patch)
      return row
    },
  }
}

describe('categories usecase', () => {
  it('trims the name on create', async () => {
    const usecase = createCategoriesUsecase({ ownerId: 1, repository: createFakeRepository() })

    const created = await usecase.create({ kind: 'expense', name: '  Food ' })

    assert.equal(created.name, 'Food')
  })

  it('returns 404 when updating or deleting a missing category', async () => {
    const usecase = createCategoriesUsecase({ ownerId: 1, repository: createFakeRepository() })

    await assert.rejects(
      usecase.update(5, { name: 'x' }),
      (error: unknown) => error instanceof AppError && error.status === 404,
    )
    await assert.rejects(
      usecase.remove(5),
      (error: unknown) => error instanceof AppError && error.status === 404,
    )
  })
})
