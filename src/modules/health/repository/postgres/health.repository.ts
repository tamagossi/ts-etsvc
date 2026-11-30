import { sql, type Kysely } from 'kysely'

import type { Database } from '../../../../drivers/postgres/schema.js'
import type { DatabasePinger } from '../../usecase/interfaces/database-pinger.interface.js'

export const createHealthRepository = (db: Kysely<Database>): DatabasePinger => ({
  ping: async (): Promise<void> => {
    await sql`select 1`.execute(db)
  },
})
