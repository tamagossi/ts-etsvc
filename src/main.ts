import type { FastifyInstance } from 'fastify'

import { buildApp } from './app.js'
import { loadConfig } from './config/config.js'
import { createDatabase } from './drivers/postgres/database.js'

let app: FastifyInstance | undefined

try {
  const { databaseUrl, host, port } = loadConfig()
  app = await buildApp(createDatabase(databaseUrl))
  await app.listen({ host, port })
} catch (error) {
  if (app) app.log.error(error)
  else console.error(error)
  process.exit(1)
}
