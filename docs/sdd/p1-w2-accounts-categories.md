# SDD: accounts and categories (P1, week 2)

Status: implemented on branch `feat/p1-w2-accounts-categories`.
Scope: the first real schema (users, accounts, categories), migrations with up and down, and the CRUD API for accounts and categories. No transactions table yet.

## 1. Problem and goal

The API has only a health route. Week 2 adds the data the expense tracker needs before any money moves: accounts (where money sits), categories (what money is for). The schema must protect stored data even when the app has a bug, because the database is the last line of defence.

Done when:

- Migrations create and drop the schema cleanly (`migrate:down` then `migrate` works).
- Bad input is rejected with a stable error code (409, 422, 400).
- Tests run in one command against Postgres in Compose.

## 2. Decisions

| Topic               | Decision                                                                                                     | Why                                                                                        | Trade-off                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Migration tool      | Kysely Migrator (`kysely/migration`)                                                                         | Already a dependency; typed; no new package                                                | Less tooling than node-pg-migrate (no CLI generator)                                |
| Migration list      | Explicit object in `migrator.ts`, not a folder scan                                                          | The compiled image has no source folder to scan                                            | Each new migration needs one line in the list                                       |
| When migrations run | A separate one-shot `migrate` service in Compose (or `npm run migrate`); `app` starts only after it succeeds | The app never serves traffic on an old schema; `docker compose up` still starts everything | One more service; two `migrate` runs at once could still race (advisory lock later) |
| Unknown fields      | Dropped silently (Fastify default); a PATCH with no `name` or `type` returns 400                             | Clients can send extra fields safely                                                       | A typo such as `opening_balanc` creates a wrong balance with no error               |
| Tests               | `node:test` + `tsx`                                                                                          | Built into Node 24, no new package                                                         | Less ergonomic than Vitest; no watch mode                                           |
| Test database       | `<name>_test`, created on demand                                                                             | Tests never wipe the dev data                                                              | One extra database on the Compose server                                            |
| Test isolation      | `--test-concurrency=1`, `TRUNCATE ... RESTART IDENTITY`                                                      | Integration files share one database                                                       | Tests run serially; fine at this size                                               |
| Users               | One table `users(id, created_at)`, one seeded row                                                            | Smallest table that makes per-user uniqueness real                                         | No auth; every request acts as the seeded user                                      |
| Money               | `BIGINT` minor units, CHECK within ±(2^53−1)                                                                 | Exact integer maths; JSON numbers stay exact                                               | Amounts above about 9 quadrillion minor units are rejected                          |
| Minor-unit exponent | `currency_exponent SMALLINT` set by the app from a table                                                     | The DB cannot know that JPY has 0 decimals and USD has 2                                   | The app table and the column must agree; the DB only checks the range 0–3           |
| Currencies          | Codes in the app table (IDR, USD, JPY, KWD, …)                                                               | An unlisted code would have an unknown exponent                                            | Supporting a new currency means a code change, not only data                        |
| Balance             | Cached column on `accounts`, default 0                                                                       | Reads are cheap; transactions stay the source of truth later                               | The cache must be kept right when transactions arrive                               |
| Negative balance    | Allowed only for `credit_card` and `loan` (CHECK)                                                            | Matches how these accounts work                                                            | The CHECK also runs on a type change (see errors)                                   |
| Opening balance     | Optional on create; `PATCH` cannot change balance                                                            | A real account can start with its real amount                                              | Balance changes only through transactions later                                     |
| Delete              | Soft delete (`deleted_at`); blocked with 409 when balance ≠ 0                                                | No money can be hidden by deleting an account                                              | A user must zero the account before deleting it                                     |
| Delete race         | One conditional `UPDATE ... WHERE balance = 0`                                                               | No check-then-act window                                                                   | A second query only runs to tell "not found" from "not empty"                       |
| Name uniqueness     | Partial unique index on `(user_id, lower(name)) WHERE deleted_at IS NULL`                                    | Case-insensitive, and a deleted name can be reused                                         | `lower()` is not full Unicode case folding; acceptable for now                      |
| Timestamps          | `TIMESTAMPTZ`; `updated_at` from a shared trigger                                                            | The rule holds for raw SQL too, not only the app                                           | One PL/pgSQL function to maintain                                                   |
| IDs                 | `BIGINT GENERATED ALWAYS AS IDENTITY`                                                                        | Standard, simple; a unique ID scheme may replace it later                                  | Sequential IDs leak how many rows exist                                             |
| Foreign keys        | `ON DELETE RESTRICT`                                                                                         | No silent loss of accounts or categories                                                   | Deleting a user needs its data removed first                                        |
| Enums               | Postgres `ENUM` for `account_type` and `category_kind`                                                       | The DB rejects unknown values                                                              | Adding a value is a migration (`ALTER TYPE`)                                        |
| Categories          | `income` and `expense` only                                                                                  | Transfers are transactions, not a category kind                                            | None now                                                                            |

## 3. Schema

```txt
users
  id          BIGINT identity PK
  created_at  TIMESTAMPTZ default now()

accounts
  id                 BIGINT identity PK
  user_id            BIGINT FK -> users.id ON DELETE RESTRICT
  name               TEXT   CHECK (name ~ '\S' AND char_length(name) <= 100)
  type               account_type ENUM (cash, bank, ewallet, credit_card, loan)
  currency           CHAR(3) default 'IDR' CHECK (currency ~ '^[A-Z]{3}$')
  currency_exponent  SMALLINT CHECK (0..3)            -- set by the app
  balance            BIGINT default 0 CHECK (±(2^53−1))
  CHECK accounts_balance_sign_by_type: balance >= 0 OR type IN (credit_card, loan)
  created_at, updated_at  TIMESTAMPTZ
  deleted_at         TIMESTAMPTZ NULL
  UNIQUE INDEX accounts_user_name_active_key (user_id, lower(name)) WHERE deleted_at IS NULL
  INDEX accounts_user_list_active_idx (user_id, id) WHERE deleted_at IS NULL
  TRIGGER accounts_set_updated_at BEFORE UPDATE -> set_updated_at()

categories
  id          BIGINT identity PK
  user_id     BIGINT FK -> users.id ON DELETE RESTRICT
  name        TEXT   CHECK (name ~ '\S' AND char_length(name) <= 100)
  kind        category_kind ENUM (income, expense)
  created_at, updated_at, deleted_at
  UNIQUE INDEX categories_user_name_active_key (user_id, lower(name)) WHERE deleted_at IS NULL
  INDEX categories_user_list_active_idx (user_id, id) WHERE deleted_at IS NULL
  TRIGGER categories_set_updated_at BEFORE UPDATE -> set_updated_at()
```

Migrations: `0001-create-users`, `0002-create-accounts` (also creates `set_updated_at()` and the `account_type` enum), `0003-create-categories`. Each has a working `down`.

## 4. API contract

All routes live under `/api/v1`. Bodies and responses are JSON with `snake_case` fields. Errors use `application/problem+json` with the fields `type`, `title`, `status`, `detail`, `instance` and a stable `code`. Validation errors add `errors: [{ message, path }]`.

### Accounts

| Method and path        | Body or query                                                                               | Success                                                                  | Errors                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `POST /accounts`       | `name`, `type`, optional `currency` (default `IDR`), optional `opening_balance` (default 0) | 201 account                                                              | 400 `validation_failed`, 409 `name_taken`, 422 `unsupported_currency`, 422 `invariant_violated` |
| `GET /accounts`        | `limit` (1–100, default 20), `offset` (≥ 0, default 0)                                      | 200 `{ data, metadata: { limit, offset, total_data } }`, ordered by `id` | 400                                                                                             |
| `GET /accounts/:id`    | —                                                                                           | 200 account                                                              | 400, 404 `not_found`                                                                            |
| `PATCH /accounts/:id`  | any of `name`, `type` (at least one; no other field)                                        | 200 account                                                              | 400, 404, 409 `name_taken`, 422 `invariant_violated`                                            |
| `DELETE /accounts/:id` | —                                                                                           | 204                                                                      | 400, 404, 409 `account_not_empty`                                                               |

Account response: `id`, `name`, `type`, `currency`, `currency_exponent`, `balance` (minor units, integer), `created_at`, `updated_at`.

### Categories

| Method and path          | Body or query                          | Success            | Errors                     |
| ------------------------ | -------------------------------------- | ------------------ | -------------------------- |
| `POST /categories`       | `name`, `kind` (`income` or `expense`) | 201 category       | 400, 409 `name_taken`      |
| `GET /categories`        | `limit`, `offset` as above             | 200 paginated list | 400                        |
| `GET /categories/:id`    | —                                      | 200 category       | 400, 404                   |
| `PATCH /categories/:id`  | any of `name`, `kind` (at least one)   | 200 category       | 400, 404, 409 `name_taken` |
| `DELETE /categories/:id` | —                                      | 204                | 400, 404                   |

Category response: `id`, `name`, `kind`, `created_at`, `updated_at`.

### Error mapping

| Source                                                                              | Status | Code                                      |
| ----------------------------------------------------------------------------------- | ------ | ----------------------------------------- |
| Fastify schema (wrong shape or type); PATCH with no `name` or `type` (usecase)      | 400    | `validation_failed`                       |
| Unknown account ID or soft-deleted account                                          | 404    | `not_found`                               |
| Unique violation on a name index (`23505`)                                          | 409    | `name_taken`                              |
| Other unique violation (`23505`)                                                    | 409    | `conflict`                                |
| Foreign key violation (`23503`)                                                     | 409    | `resource_in_use`                         |
| Non-zero balance on delete                                                          | 409    | `account_not_empty`                       |
| Check violation (`23514`), for example a type change that leaves a negative balance | 422    | `invariant_violated`                      |
| Currency not in the app table                                                       | 422    | `unsupported_currency`                    |
| Anything else                                                                       | 500    | `internal_error` (cause logged, not sent) |

## 5. Known limits and next steps

- No auth. The seeded user is hard-wired in `buildApp`. Replace it with real identity before any multi-user use.
- Currency list is in code. A new currency is a code change, so the exponent always matches the table.
- Migrations run in the `migrate` service, not in the app. Two `migrate` runs at the same time could race; an advisory lock fixes that when needed.
- Unknown fields are silently dropped. A money typo therefore creates a wrong balance with no error. A server-side warning log would help; not decided.
- No OpenAPI document yet. CLAUDE.md asks for one once resource endpoints exist; that is a follow-up.
- No pagination cursor. Offset is fine for this size; a large table needs cursor pagination.
- The `balance` cache has no writer yet. Transactions (next step) must update it in the same transaction as the transaction row.
