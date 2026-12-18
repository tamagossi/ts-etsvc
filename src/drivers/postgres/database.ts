import { Kysely, PostgresDialect } from 'kysely'
import { types as pgTypes, Pool } from 'pg'

import type { Database } from './schema.js'

const INT8_OID = 20

// pg returns BIGINT as a string. Our BIGINT columns are money in minor units and ids,
// both kept within the safe integer range by CHECKs and the API schema, so a Number is exact.
// Anything above that range is a bug, so fail loudly instead of rounding.
const parseBigint = (value: string): number => {
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`BIGINT value ${value} is outside the safe integer range`)
  }

  return parsed
}

export const createDatabase = (connectionString: string): Kysely<Database> => {
  const pool = new Pool({
    connectionString,
    types: {
      getTypeParser: (oid, format) =>
        oid === INT8_OID ? parseBigint : pgTypes.getTypeParser(oid, format),
    },
  })

  // Without this listener, an idle connection lost when the database stops crashes the process.
  // shortcut: logs with console.error because the driver has no logger, move it to the app logger later.
  pool.on('error', (error) => {
    console.error('postgres pool error', error)
  })

  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  })
}
