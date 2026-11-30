import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'

import type { Database } from './schema.js'

export const createDatabase = (connectionString: string): Kysely<Database> => {
  const pool = new Pool({ connectionString })

  // Without this listener, an idle connection lost when the database stops crashes the process.
  // shortcut: logs with console.error because the driver has no logger, move it to the app logger later.
  pool.on('error', (error) => {
    console.error('postgres pool error', error)
  })

  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  })
}
