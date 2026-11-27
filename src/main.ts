import { buildApp } from './app.js'
import { loadConfig } from './config/config.js'

const app = await buildApp()

try {
  const { host, port } = loadConfig()
  await app.listen({ host, port })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
