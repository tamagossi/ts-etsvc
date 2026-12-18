import { sql, type Kysely } from 'kysely'
import type { Migration } from 'kysely/migration'

// The smallest users table that makes per-user uniqueness real.
// There is no auth yet, so one user is seeded and every request acts as that user.
export const up = async (db: Kysely<unknown>): Promise<void> => {
  await sql`
    CREATE TABLE users (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.execute(db)
  await sql`INSERT INTO users DEFAULT VALUES`.execute(db)
}

export const down = async (db: Kysely<unknown>): Promise<void> => {
  await sql`DROP TABLE users`.execute(db)
}

export const migration: Migration = { down, up }
