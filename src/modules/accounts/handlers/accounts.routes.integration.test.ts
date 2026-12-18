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

const createAccount = (body: Record<string, unknown>) =>
  app.inject({ method: 'POST', payload: body, url: '/api/v1/accounts' })

describe('POST /api/v1/accounts', () => {
  it('creates an account with IDR defaults and returns 201', async () => {
    const response = await createAccount({ name: 'Wallet', type: 'cash' })

    assert.equal(response.statusCode, 201)
    const body = response.json()
    assert.equal(body.name, 'Wallet')
    assert.equal(body.currency, 'IDR')
    assert.equal(body.currency_exponent, 0)
    assert.equal(body.balance, 0)
    assert.ok(body.created_at)
  })

  it('returns 409 name_taken for the same name in a different case', async () => {
    await createAccount({ name: 'Wallet', type: 'cash' })

    const response = await createAccount({ name: 'WALLET', type: 'bank' })

    assert.equal(response.statusCode, 409)
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8')
    assert.equal(response.json().code, 'name_taken')
  })

  it('returns 422 for a negative opening balance on a cash account', async () => {
    const response = await createAccount({ name: 'Cash', opening_balance: -1, type: 'cash' })

    assert.equal(response.statusCode, 422)
    assert.equal(response.json().code, 'invariant_violated')
  })

  it('accepts a negative opening balance on a credit card', async () => {
    const response = await createAccount({
      name: 'Card',
      opening_balance: -500,
      type: 'credit_card',
    })

    assert.equal(response.statusCode, 201)
    assert.equal(response.json().balance, -500)
  })

  it('returns 400 with the field path for a wrong type value', async () => {
    const response = await createAccount({ name: 'X', type: 'crypto' })

    assert.equal(response.statusCode, 400)
    assert.equal(response.json().code, 'validation_failed')
    assert.ok(response.json().errors.length > 0)
  })

  it('ignores an unknown field such as balance, so the balance stays 0', async () => {
    const response = await createAccount({ balance: 999, name: 'X', type: 'cash' })

    assert.equal(response.statusCode, 201)
    assert.equal(response.json().balance, 0)
  })

  it('returns 422 for a currency that is not in the table', async () => {
    const response = await createAccount({ currency: 'XXX', name: 'X', type: 'cash' })

    assert.equal(response.statusCode, 422)
    assert.equal(response.json().code, 'unsupported_currency')
  })
})

describe('GET /api/v1/accounts', () => {
  it('returns data and metadata with a default limit of 20', async () => {
    await createAccount({ name: 'A', type: 'cash' })
    await createAccount({ name: 'B', type: 'bank' })

    const response = await app.inject({ method: 'GET', url: '/api/v1/accounts' })

    assert.equal(response.statusCode, 200)
    const body = response.json()
    assert.deepEqual(
      body.data.map((item: { name: string }) => item.name),
      ['A', 'B'],
    )
    assert.deepEqual(body.metadata, { limit: 20, offset: 0, total_data: 2 })
  })

  it('returns 400 when the limit is above 100', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/accounts?limit=101' })

    assert.equal(response.statusCode, 400)
  })
})

describe('GET /api/v1/accounts/:id', () => {
  it('returns 404 when the account does not exist', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/accounts/999' })

    assert.equal(response.statusCode, 404)
    assert.equal(response.json().code, 'not_found')
  })

  it('returns 400 for an id that is not an integer', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/accounts/abc' })

    assert.equal(response.statusCode, 400)
  })
})

describe('PATCH /api/v1/accounts/:id', () => {
  it('renames the account and returns 200', async () => {
    const created = (await createAccount({ name: 'Old', type: 'cash' })).json()

    const response = await app.inject({
      method: 'PATCH',
      payload: { name: 'New' },
      url: `/api/v1/accounts/${created.id}`,
    })

    assert.equal(response.statusCode, 200)
    assert.equal(response.json().name, 'New')
  })

  it('returns 400 when the only field sent is balance, which PATCH drops', async () => {
    const created = (await createAccount({ name: 'Wallet', type: 'cash' })).json()

    const response = await app.inject({
      method: 'PATCH',
      payload: { balance: 100 },
      url: `/api/v1/accounts/${created.id}`,
    })

    assert.equal(response.statusCode, 400)
    assert.equal(response.json().code, 'validation_failed')
  })

  it('ignores balance when it comes with a real change', async () => {
    const created = (await createAccount({ name: 'Wallet', type: 'cash' })).json()

    const response = await app.inject({
      method: 'PATCH',
      payload: { balance: 100, name: 'Renamed' },
      url: `/api/v1/accounts/${created.id}`,
    })

    assert.equal(response.statusCode, 200)
    assert.equal(response.json().name, 'Renamed')
    assert.equal(response.json().balance, 0)
  })

  it('returns 422 when a type change would make a negative balance invalid', async () => {
    const created = (
      await createAccount({ name: 'Card', opening_balance: -10, type: 'credit_card' })
    ).json()

    const response = await app.inject({
      method: 'PATCH',
      payload: { type: 'bank' },
      url: `/api/v1/accounts/${created.id}`,
    })

    assert.equal(response.statusCode, 422)
  })
})

describe('DELETE /api/v1/accounts/:id', () => {
  it('returns 409 while the balance is not zero', async () => {
    const created = (
      await createAccount({ name: 'Card', opening_balance: -10, type: 'credit_card' })
    ).json()

    const response = await app.inject({ method: 'DELETE', url: `/api/v1/accounts/${created.id}` })

    assert.equal(response.statusCode, 409)
    assert.equal(response.json().code, 'account_not_empty')
  })

  it('soft deletes a zero-balance account (204), then GET returns 404', async () => {
    const created = (await createAccount({ name: 'Wallet', type: 'cash' })).json()

    const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/accounts/${created.id}` })
    assert.equal(deleted.statusCode, 204)
    assert.equal(deleted.body, '')

    const fetched = await app.inject({ method: 'GET', url: `/api/v1/accounts/${created.id}` })
    assert.equal(fetched.statusCode, 404)

    const row = await db
      .selectFrom('accounts')
      .select('deleted_at')
      .where('id', '=', created.id)
      .executeTakeFirst()
    assert.ok(row?.deleted_at instanceof Date)
  })
})
