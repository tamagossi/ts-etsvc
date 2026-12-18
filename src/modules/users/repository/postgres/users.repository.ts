import type { Kysely } from 'kysely'

import type { Database } from '../../../../drivers/postgres/schema.js'

// Returns the one user created by migration 0001. Used until auth exists.
export const createUsersRepository = (db: Kysely<Database>) => ({
  findSeededUserId: async (): Promise<number> => {
    const row = await db
      .selectFrom('users')
      .select('id')
      .orderBy('id', 'asc')
      .limit(1)
      .executeTakeFirstOrThrow()

    return row.id
  },
})
