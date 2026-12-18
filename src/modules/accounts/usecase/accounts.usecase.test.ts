import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { AppError } from '../../../shared/errors/app-error.js'
import type { Account } from '../model/account.model.js'
import { createAccountsUsecase } from './accounts.usecase.js'
import type { AccountsRepository, NewAccount } from './interfaces/accounts-repository.interface.js'

const OWNER = 1

// A fake that keeps accounts in memory and mirrors the rules the real repository relies on.
const createFakeRepository = (seed: Account[] = []) => {
  const rows = [...seed]
  let nextId = rows.length + 1
  const repository: AccountsRepository = {
    findActive: async (_userId, id) => rows.find((row) => row.id === id),
    insert: async (input: NewAccount) => {
      const now = new Date()
      const account: Account = {
        balance: input.balance,
        createdAt: now,
        currency: input.currency,
        currencyExponent: input.currencyExponent,
        id: nextId++,
        name: input.name,
        type: input.type,
        updatedAt: now,
      }
      rows.push(account)
      return account
    },
    listActive: async (_userId, page) => ({
      rows: rows.slice(page.offset, page.offset + page.limit),
      total: rows.length,
    }),
    softDelete: async (_userId, id) => {
      const index = rows.findIndex((row) => row.id === id)
      if (index === -1) return 'not_found'
      if (rows[index]!.balance !== 0) return 'not_empty'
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

  return { repository, rows }
}

const account = (overrides: Partial<Account> = {}): Account => ({
  balance: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  currency: 'IDR',
  currencyExponent: 0,
  id: 1,
  name: 'Wallet',
  type: 'cash',
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
})

describe('accounts usecase: create', () => {
  it('defaults to IDR with exponent 0 and a zero balance', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    const created = await usecase.create({ name: 'Wallet', type: 'cash' })

    assert.equal(created.currency, 'IDR')
    assert.equal(created.currencyExponent, 0)
    assert.equal(created.balance, 0)
  })

  it('stores the exponent for the currency, not a guess', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    const created = await usecase.create({ currency: 'USD', name: 'Card', type: 'bank' })

    assert.equal(created.currencyExponent, 2)
  })

  it('rejects a currency that is not in the table with 422', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    await assert.rejects(
      usecase.create({ currency: 'XXX', name: 'Odd', type: 'cash' }),
      (error: unknown) =>
        error instanceof AppError && error.status === 422 && error.code === 'unsupported_currency',
    )
  })

  it('allows a negative opening balance only for credit_card and loan', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    await assert.rejects(
      usecase.create({ name: 'Bank', openingBalance: -1, type: 'bank' }),
      AppError,
    )

    const card = await usecase.create({ name: 'Card', openingBalance: -500, type: 'credit_card' })
    assert.equal(card.balance, -500)
  })

  it('trims the name before storing it', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    const created = await usecase.create({ name: '  Wallet  ', type: 'cash' })

    assert.equal(created.name, 'Wallet')
  })
})

describe('accounts usecase: update', () => {
  it('returns 404 for an account that does not exist', async () => {
    const { repository } = createFakeRepository()
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    await assert.rejects(
      usecase.update(99, { name: 'x' }),
      (error: unknown) => error instanceof AppError && error.status === 404,
    )
  })

  it('changes only the fields given', async () => {
    const { repository } = createFakeRepository([account({ id: 1, name: 'Old', type: 'cash' })])
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    const updated = await usecase.update(1, { type: 'bank' })

    assert.equal(updated.name, 'Old')
    assert.equal(updated.type, 'bank')
  })
})

describe('accounts usecase: remove', () => {
  it('blocks delete when the balance is not zero, with 409', async () => {
    const { repository, rows } = createFakeRepository([account({ balance: 1000, id: 1 })])
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    await assert.rejects(
      usecase.remove(1),
      (error: unknown) =>
        error instanceof AppError && error.status === 409 && error.code === 'account_not_empty',
    )
    assert.equal(rows.length, 1)
  })

  it('deletes an account with a zero balance', async () => {
    const { repository, rows } = createFakeRepository([account({ id: 1 })])
    const usecase = createAccountsUsecase({ ownerId: OWNER, repository })

    await usecase.remove(1)

    assert.equal(rows.length, 0)
  })
})
