import { sql, type Kysely } from 'kysely'
import type { Migration } from 'kysely/migration'

// The set_updated_at() function is shared with the categories table (migration 0003).
export const up = async (db: Kysely<unknown>): Promise<void> => {
  await sql`
    CREATE FUNCTION set_updated_at() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      NEW.updated_at := now();
      RETURN NEW;
    END;
    $$
  `.execute(db)

  await sql`CREATE TYPE account_type AS ENUM ('cash', 'bank', 'ewallet', 'credit_card', 'loan')`.execute(
    db,
  )

  // balance is a cache of the sum of transactions (added later). It is BIGINT minor units,
  // so 1 IDR = 1, 1 USD = 100 cents. currency_exponent is set by the app from its currency table.
  await sql`
    CREATE TABLE accounts (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
      name TEXT NOT NULL CHECK (name ~ '\\S' AND char_length(name) <= 100),
      type account_type NOT NULL,
      currency CHAR(3) NOT NULL DEFAULT 'IDR' CHECK (currency ~ '^[A-Z]{3}$'),
      currency_exponent SMALLINT NOT NULL CHECK (currency_exponent BETWEEN 0 AND 3),
      balance BIGINT NOT NULL DEFAULT 0
        CHECK (balance BETWEEN -9007199254740991 AND 9007199254740991),
      CONSTRAINT accounts_balance_sign_by_type
        CHECK (balance >= 0 OR type IN ('credit_card', 'loan')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ
    )
  `.execute(db)

  // Names are unique per user, ignoring case, among rows that are not soft-deleted.
  await sql`
    CREATE UNIQUE INDEX accounts_user_name_active_key
      ON accounts (user_id, lower(name))
      WHERE deleted_at IS NULL
  `.execute(db)

  await sql`
    CREATE INDEX accounts_user_list_active_idx
      ON accounts (user_id, id)
      WHERE deleted_at IS NULL
  `.execute(db)

  await sql`
    CREATE TRIGGER accounts_set_updated_at
      BEFORE UPDATE ON accounts
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()
  `.execute(db)
}

export const down = async (db: Kysely<unknown>): Promise<void> => {
  await sql`DROP TABLE accounts`.execute(db)
  await sql`DROP TYPE account_type`.execute(db)
  await sql`DROP FUNCTION set_updated_at()`.execute(db)
}

export const migration: Migration = { down, up }
