import { sql, type Kysely } from 'kysely'
import { Pool } from 'pg'

import { loadConfig } from '../../config/config.js'
import { createDatabase } from './database.js'
import { createMigrator } from './migrator.js'
import type { Database } from './schema.js'

// Integration tests never touch the dev database: they use `<name>_test` next to it.
const testUrl = (): { maintenanceUrl: string; name: string; url: string } => {
  const base = new URL(loadConfig().databaseUrl)
  const devName = base.pathname.slice(1)
  const name = `${devName}_test`

  const url = new URL(base)
  url.pathname = `/${name}`

  const maintenance = new URL(base)
  maintenance.pathname = '/postgres'

  return { maintenanceUrl: maintenance.toString(), name, url: url.toString() }
}

const ensureDatabase = async (maintenanceUrl: string, name: string): Promise<void> => {
  const pool = new Pool({ connectionString: maintenanceUrl })
  try {
    const existing = await pool.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])
    if (existing.rowCount === 0) {
      // The name comes from DATABASE_URL, and identifiers can't be parameterized, so quote it.
      await pool.query(`CREATE DATABASE "${name.replaceAll('"', '""')}"`)
    }
  } finally {
    await pool.end()
  }
}

// Creates the test database if needed and migrates it to the latest version.
export const setupTestDatabase = async (): Promise<Kysely<Database>> => {
  const { maintenanceUrl, name, url } = testUrl()
  await ensureDatabase(maintenanceUrl, name)

  const db = createDatabase(url)
  const { error } = await createMigrator(db).migrateToLatest()
  if (error) throw error

  return db
}

// Clears test data between tests and restarts identities so ids are predictable.
// The seeded user from migration 0001 is kept on purpose.
export const resetTestData = async (db: Kysely<Database>): Promise<void> => {
  await sql`TRUNCATE accounts, categories RESTART IDENTITY`.execute(db)
}
