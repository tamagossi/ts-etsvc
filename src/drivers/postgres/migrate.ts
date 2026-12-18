import { loadConfig } from '../../config/config.js'
import { createDatabase } from './database.js'
import { createMigrator } from './migrator.js'

// Usage: tsx src/drivers/postgres/migrate.ts up | down
// `up` migrates to the latest version. `down` undoes one step.
const direction = process.argv[2]
if (direction !== 'up' && direction !== 'down') {
  console.error('usage: migrate.ts up | down')
  process.exit(2)
}

const db = createDatabase(loadConfig().databaseUrl)

try {
  const migrator = createMigrator(db)
  const { error, results } =
    direction === 'up' ? await migrator.migrateToLatest() : await migrator.migrateDown()

  for (const result of results ?? []) {
    console.log(`${result.direction} ${result.migrationName}: ${result.status}`)
  }

  if (error) throw error
} catch (error) {
  console.error('migration failed', error)
  process.exitCode = 1
} finally {
  await db.destroy()
}
