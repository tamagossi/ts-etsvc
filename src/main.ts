import type { FastifyInstance } from 'fastify'

import { buildApp } from './app.js'
import { loadConfig } from './config/config.js'
import { createDatabase } from './drivers/postgres/database.js'
import { createMigrator } from './drivers/postgres/migrator.js'

let app: FastifyInstance | undefined

try {
  const { databaseUrl, host, port } = loadConfig()
  const db = createDatabase(databaseUrl)

  // Migrations run before we accept traffic. Single instance for now; two replicas
  // starting together would race, which a Postgres advisory lock would fix later.
  const { error } = await createMigrator(db).migrateToLatest()
  if (error) throw error

  app = await buildApp(db)
  await app.listen({ host, port })
} catch (error) {
  if (app) app.log.error(error)
  else console.error(error)
  process.exit(1)
}
