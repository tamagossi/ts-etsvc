import { sql, type Kysely } from 'kysely'
import type { Migration } from 'kysely/migration'

// Transfers are not a category kind. They will be a transaction type in a later step.
export const up = async (db: Kysely<unknown>): Promise<void> => {
  await sql`CREATE TYPE category_kind AS ENUM ('income', 'expense')`.execute(db)

  await sql`
    CREATE TABLE categories (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      name TEXT NOT NULL CHECK (name ~ '\\S' AND char_length(name) <= 100),
      kind category_kind NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ
    )
  `.execute(db)

  await sql`
    CREATE UNIQUE INDEX categories_user_name_active_key
      ON categories (user_id, lower(name))
      WHERE deleted_at IS NULL
  `.execute(db)

  await sql`
    CREATE INDEX categories_user_list_active_idx
      ON categories (user_id, id)
      WHERE deleted_at IS NULL
  `.execute(db)

  await sql`
    CREATE TRIGGER categories_set_updated_at
      BEFORE UPDATE ON categories
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()
  `.execute(db)
}

export const down = async (db: Kysely<unknown>): Promise<void> => {
  await sql`DROP TABLE categories`.execute(db)
  await sql`DROP TYPE category_kind`.execute(db)
}

export const migration: Migration = { down, up }
