import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { sql, type Kysely } from 'kysely'
import { DatabaseError } from 'pg'

import { createMigrator } from './migrator.js'
import type { Database } from './schema.js'
import { resetTestData, setupTestDatabase } from './test-database.js'

let db: Kysely<Database>

const expectDbError = async (code: string, action: () => Promise<unknown>): Promise<void> => {
  await assert.rejects(
    action,
    (error: unknown) => error instanceof DatabaseError && error.code === code,
  )
}

before(async () => {
  db = await setupTestDatabase()
})

after(async () => {
  await db.destroy()
})

describe('migrations', () => {
  it('down and up again leaves the schema and the seeded user in place', async () => {
    const migrator = createMigrator(db)
    for (let step = 0; step < 3; step++) {
      const { error } = await migrator.migrateDown()
      assert.equal(error, undefined)
    }

    const afterDown = await sql<{ exists: boolean }>`
      SELECT to_regclass('public.accounts') IS NOT NULL AS exists`.execute(db)
    assert.equal(afterDown.rows[0]?.exists, false)

    const { error } = await migrator.migrateToLatest()
    assert.equal(error, undefined)

    const seeded = await db.selectFrom('users').select('id').execute()
    assert.equal(seeded.length, 1)
  })
})

describe('accounts constraints', () => {
  before(async () => {
    await resetTestData(db)
  })

  const insertAccount = (values: {
    balance?: number
    name?: string
    type: 'bank' | 'cash' | 'credit_card' | 'ewallet' | 'loan'
    userId?: number
  }) =>
    db
      .insertInto('accounts')
      .values({
        balance: values.balance ?? 0,
        currency: 'IDR',
        currency_exponent: 0,
        name: values.name ?? 'Wallet',
        type: values.type,
        user_id: values.userId ?? 1,
      })
      .execute()

  it('rejects a negative balance on a cash account (CHECK)', async () => {
    await expectDbError('23514', () => insertAccount({ balance: -1, type: 'cash' }))
  })

  it('allows a negative balance on credit_card and loan', async () => {
    await insertAccount({ balance: -100, name: 'Card', type: 'credit_card' })
    await insertAccount({ balance: -100, name: 'Loan', type: 'loan' })
  })

  it('rejects an empty or whitespace-only name (CHECK)', async () => {
    await expectDbError('23514', () => insertAccount({ name: '   ', type: 'cash' }))
  })

  it('rejects a name that is the same as an active one, ignoring case (partial unique index)', async () => {
    await insertAccount({ name: 'Savings', type: 'bank' })
    await expectDbError('23505', () => insertAccount({ name: 'SAVINGS', type: 'bank' }))
  })

  it('lets a soft-deleted name be reused', async () => {
    await db
      .updateTable('accounts')
      .set({ deleted_at: new Date() })
      .where('name', '=', 'Savings')
      .execute()

    await insertAccount({ name: 'Savings', type: 'bank' })
  })

  it('rejects an unknown account type (enum)', async () => {
    await expectDbError('22P02', () =>
      db
        .insertInto('accounts')
        .values({
          currency: 'IDR',
          currency_exponent: 0,
          name: 'Odd',
          type: 'crypto' as never,
          user_id: 1,
        })
        .execute(),
    )
  })

  it('keeps balance exact as a number and sets updated_at on update (trigger)', async () => {
    const created = await db
      .insertInto('accounts')
      .values({
        balance: 123456789,
        currency: 'IDR',
        currency_exponent: 0,
        name: 'Big',
        type: 'bank',
        user_id: 1,
      })
      .returningAll()
      .executeTakeFirstOrThrow()

    assert.equal(created.balance, 123456789)
    assert.equal(typeof created.balance, 'number')

    await new Promise((resolve) => setTimeout(resolve, 20))
    const updated = await db
      .updateTable('accounts')
      .set({ name: 'Big renamed' })
      .where('id', '=', created.id)
      .returningAll()
      .executeTakeFirstOrThrow()

    assert.ok(updated.updated_at.getTime() > created.updated_at.getTime())
  })

  it('restricts deleting a referenced user (FK RESTRICT)', async () => {
    const extra = await db
      .insertInto('users')
      .defaultValues()
      .returning('id')
      .executeTakeFirstOrThrow()
    await insertAccount({ name: 'Owned', type: 'cash', userId: extra.id })

    await expectDbError('23503', () => db.deleteFrom('users').where('id', '=', extra.id).execute())
  })
})
