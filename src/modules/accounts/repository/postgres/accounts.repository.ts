import { sql, type Kysely, type Selectable } from 'kysely'

import { mapPgError } from '../../../../drivers/postgres/pg-error.js'
import type { AccountsTable, Database } from '../../../../drivers/postgres/schema.js'
import type { Account } from '../../model/account.model.js'
import type {
  AccountsRepository,
  DeleteOutcome,
} from '../../usecase/interfaces/accounts-repository.interface.js'

type AccountRow = Selectable<AccountsTable>

const toAccount = (row: AccountRow): Account => ({
  balance: row.balance,
  createdAt: row.created_at,
  currency: row.currency.trim(), // CHAR(3) is padded when shorter; our codes are always 3 letters
  currencyExponent: row.currency_exponent,
  id: row.id,
  name: row.name,
  type: row.type,
  updatedAt: row.updated_at,
})

export const createAccountsRepository = (db: Kysely<Database>): AccountsRepository => ({
  findActive: async (userId, id) => {
    const row = await db
      .selectFrom('accounts')
      .selectAll()
      .where('user_id', '=', userId)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst()

    return row ? toAccount(row) : undefined
  },

  insert: async (input) => {
    try {
      const row = await db
        .insertInto('accounts')
        .values({
          balance: input.balance,
          currency: input.currency,
          currency_exponent: input.currencyExponent,
          name: input.name,
          type: input.type,
          user_id: input.userId,
        })
        .returningAll()
        .executeTakeFirstOrThrow()

      return toAccount(row)
    } catch (error) {
      throw mapPgError(error)
    }
  },

  listActive: async (userId, page) => {
    // Order by id so pages are stable. The index on (user_id, id) covers this query.
    const rows = await db
      .selectFrom('accounts')
      .selectAll()
      .where('user_id', '=', userId)
      .where('deleted_at', 'is', null)
      .orderBy('id', 'asc')
      .limit(page.limit)
      .offset(page.offset)
      .execute()

    const counted = await db
      .selectFrom('accounts')
      .select(sql<number>`count(*)`.as('total'))
      .where('user_id', '=', userId)
      .where('deleted_at', 'is', null)
      .executeTakeFirstOrThrow()

    return { rows: rows.map(toAccount), total: Number(counted.total) }
  },

  // One conditional UPDATE, so a concurrent balance change cannot slip between a check and a delete.
  softDelete: async (userId, id): Promise<DeleteOutcome> => {
    const deleted = await db
      .updateTable('accounts')
      .set({ deleted_at: sql<Date>`now()` })
      .where('user_id', '=', userId)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .where('balance', '=', 0)
      .returning('id')
      .executeTakeFirst()

    if (deleted) return 'deleted'

    // Nothing changed: either the account is missing, or its balance is not zero.
    const stillActive = await db
      .selectFrom('accounts')
      .select('id')
      .where('user_id', '=', userId)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst()

    return stillActive ? 'not_empty' : 'not_found'
  },

  updateActive: async (userId, id, patch) => {
    try {
      const row = await db
        .updateTable('accounts')
        .set({
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.type !== undefined ? { type: patch.type } : {}),
        })
        .where('user_id', '=', userId)
        .where('id', '=', id)
        .where('deleted_at', 'is', null)
        .returningAll()
        .executeTakeFirst()

      return row ? toAccount(row) : undefined
    } catch (error) {
      throw mapPgError(error)
    }
  },
})
