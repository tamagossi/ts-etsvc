import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export interface AppConfig {
  host: string
  port: number
}

// Real environment variables win over both files: loadEnvFile never overrides them.
// .env.local is for personal overrides and is git-ignored.
for (const name of ['.env.local', '.env']) {
  const file = fileURLToPath(new URL(`../../${name}`, import.meta.url))
  if (existsSync(file)) process.loadEnvFile(file)
}

const readPort = (name: string): number => {
  const raw = process.env[name]
  const port = Number(raw)

  if (raw === undefined || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535, got "${raw ?? ''}"`)
  }

  return port
}

const readHost = (name: string): string => {
  const host = process.env[name]
  if (!host) throw new Error(`${name} must be set`)

  return host
}

export const loadConfig = (): AppConfig => {
  return {
    host: readHost('APP_HOST'),
    port: readPort('APP_PORT'),
  }
}
