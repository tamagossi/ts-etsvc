interface DatabasePinger {
  ping(): Promise<void>
}

export const createCheckHealth = (pinger: DatabasePinger) => {
  return async (): Promise<void> => {
    await pinger.ping()
  }
}
