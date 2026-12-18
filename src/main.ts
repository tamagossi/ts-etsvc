import type { FastifyInstance } from 'fastify'

import { buildApp } from './app.js'
import { loadConfig } from './config/config.js'
import { createDatabase } from './drivers/postgres/database.js'

let app: FastifyInstance | undefined

try {
  // Migrations are not run here. The `migrate` service in compose.yaml (or `npm run migrate`) runs them first.
  const { databaseUrl, host, port } = loadConfig()
  const db = createDatabase(databaseUrl)

  app = await buildApp(db)
  await app.listen({ host, port })
} catch (error) {
  if (app) app.log.error(error)
  else console.error(error)
  process.exit(1)
}
