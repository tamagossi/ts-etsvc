import { sql, type Kysely } from 'kysely'

import type { Database } from '../../../../drivers/postgres/schema.js'

export const createHealthRepository = (db: Kysely<Database>) => ({
  ping: async (): Promise<void> => {
    await sql`select 1`.execute(db)
  },
})
