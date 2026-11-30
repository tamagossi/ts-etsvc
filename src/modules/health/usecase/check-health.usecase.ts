import type { DatabasePinger } from './interfaces/database-pinger.interface.js'

export const createCheckHealth = (pinger: DatabasePinger) => {
  return async (): Promise<void> => {
    await pinger.ping()
  }
}
