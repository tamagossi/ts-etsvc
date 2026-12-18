import type { Kysely } from 'kysely'
import { Migrator, type Migration } from 'kysely/migration'

import { migration as createUsers } from './migrations/0001-create-users.js'
import { migration as createAccounts } from './migrations/0002-create-accounts.js'
import { migration as createCategories } from './migrations/0003-create-categories.js'
import type { Database } from './schema.js'

// Explicit list, not a folder scan: the compiled image has to find every migration without
// loading files by path at runtime. Names sort in the order they must run.
const migrations: Record<string, Migration> = {
  '0001-create-users': createUsers,
  '0002-create-accounts': createAccounts,
  '0003-create-categories': createCategories,
}

export const createMigrator = (db: Kysely<Database>): Migrator =>
  new Migrator({
    db,
    provider: {
      getMigrations: async () => migrations,
    },
  })
