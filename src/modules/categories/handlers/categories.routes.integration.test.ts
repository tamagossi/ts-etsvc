import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import type { FastifyInstance } from 'fastify'
import type { Kysely } from 'kysely'

import { buildApp } from '../../../app.js'
import type { Database } from '../../../drivers/postgres/schema.js'
import { resetTestData, setupTestDatabase } from '../../../drivers/postgres/test-database.js'

let db: Kysely<Database>
let app: FastifyInstance

before(async () => {
  db = await setupTestDatabase()
  app = await buildApp(db)
})

after(async () => {
  await app.close()
})

beforeEach(async () => {
  await resetTestData(db)
})

const createCategory = (body: Record<string, unknown>) =>
  app.inject({ method: 'POST', payload: body, url: '/api/v1/categories' })

describe('categories API', () => {
  it('creates, lists, reads, renames and deletes a category', async () => {
    const created = await createCategory({ kind: 'expense', name: 'Food' })
    assert.equal(created.statusCode, 201)
    const category = created.json()
    assert.equal(category.kind, 'expense')

    const listed = await app.inject({ method: 'GET', url: '/api/v1/categories' })
    assert.equal(listed.json().metadata.total_data, 1)

    const read = await app.inject({ method: 'GET', url: `/api/v1/categories/${category.id}` })
    assert.equal(read.statusCode, 200)

    const renamed = await app.inject({
      method: 'PATCH',
      payload: { name: 'Groceries' },
      url: `/api/v1/categories/${category.id}`,
    })
    assert.equal(renamed.json().name, 'Groceries')

    const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/categories/${category.id}` })
    assert.equal(deleted.statusCode, 204)
  })

  it('returns 409 name_taken for a duplicate name regardless of case', async () => {
    await createCategory({ kind: 'expense', name: 'Food' })

    const response = await createCategory({ kind: 'income', name: 'food' })

    assert.equal(response.statusCode, 409)
    assert.equal(response.json().code, 'name_taken')
  })

  it('returns 400 for a kind that is not income or expense (transfer is not a kind)', async () => {
    const response = await createCategory({ kind: 'transfer', name: 'Move money' })

    assert.equal(response.statusCode, 400)
  })

  it('returns 404 for a missing category on PATCH and DELETE', async () => {
    const patched = await app.inject({
      method: 'PATCH',
      payload: { name: 'x' },
      url: '/api/v1/categories/999',
    })
    const deleted = await app.inject({ method: 'DELETE', url: '/api/v1/categories/999' })

    assert.equal(patched.statusCode, 404)
    assert.equal(deleted.statusCode, 404)
  })
})
