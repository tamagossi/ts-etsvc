# ts-etsvc

Expense tracker API. A learning project. Pass test: a fresh clone starts with one command, the monthly report is correct, and I can draw the tables from memory. The roadmap is in `README.md`.

## How to help

- I write the code. You give checks, reviews, questions and tests. Don't write the solution unless I ask for it.
- For a coding exercise, put a question comment in a stub file and give me tests.
- Explain one part at a time. Start with a short recommendation.
- Propose a plan and wait for my approval before you add files, add dependencies or change the structure.

## Status

Week 2 built: users, accounts and categories tables with constraints, migrations with up and down, the accounts and categories API, and tests. Design notes are in `docs/sdd/p1-w2-accounts-categories.md`.

## Tech stack

- Decided: TypeScript, Node.js, PostgreSQL, Docker Compose, Fastify, npm.
- Decided (week 2): Kysely as the database library and its built-in Migrator for migrations; `node:test` with `tsx` as the test runner.
- Not decided: linter and formatter changes, load test tool, host.

## Architecture: three layers

```txt
src/
├── app.ts                        # builds the Fastify instance, registers plugins and module routes
├── main.ts                       # composition root: reads config, starts listening
├── modules/
│   └── <feature>/
│       ├── handlers/             # layer 1: transport
│       │   ├── *.routes.ts       # Fastify plugin that registers this module's routes
│       │   └── interfaces/       # only if a handler needs a port
│       ├── usecase/              # layer 2: workflow and business rules
│       │   └── interfaces/       # what the usecase needs, such as a repository
│       ├── repository/postgres/  # layer 3: queries and row mapping
│       ├── model/                # domain types
│       └── utils/                # DTOs and mappers for this feature
├── drivers/postgres/             # connections to outside systems
└── config/                       # environment variables
```

| Part         | Does                                                                   | Never does                                |
| ------------ | ---------------------------------------------------------------------- | ----------------------------------------- |
| `handlers`   | reads the request, checks its shape, maps the response                 | business rules, SQL                       |
| `usecase`    | runs the workflow, applies business rules, sets transaction boundaries | HTTP types, SQL, database library imports |
| `repository` | runs queries, maps rows to models                                      | business decisions, HTTP                  |
| `drivers`    | opens and closes connections                                           | queries                                   |
| `config`     | reads and validates `process.env` (the only place that does)           | anything else                             |

- Dependencies point one way: `handlers` → `usecase` → `usecase/interfaces` ← `repository`.
- Pass dependencies in explicitly. No hidden globals and no circular imports.
- Add an interface only when a consumer needs one. Keep it small.
- A module never imports another module's repository or database types.
- Create a folder only when it has a file.
- Shared folders hold technical code used by many modules, never business models.

## From the Go convention to TypeScript

| Go convention                       | Here                                                                             |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `cmd/api/main.go`                   | `src/main.ts`                                                                    |
| `modules/<feature>/`                | `src/modules/<feature>/`                                                         |
| `usecase/interfaces/*_interface.go` | `usecase/interfaces/*.interface.ts`                                              |
| Interfaces are satisfied implicitly | Same idea: TypeScript matches by shape, so an object with the right methods fits |
| `NewX(dep)` constructor             | factory `createX(dep)` or a class constructor                                    |
| `context.Context`                   | pass an `AbortSignal` or timeout where the library supports it                   |
| returned `error`                    | throw typed errors; the handler turns them into HTTP responses                   |
| `json:"snake_case"` tags            | map `camelCase` to `snake_case` in the DTO mapper                                |
| `gofmt`, `go vet`                   | the chosen formatter and linter, plus `tsc --noEmit`                             |
| `platform/`                         | split into `drivers/` and `config/` (this project's choice)                      |

An illustration with a different feature:

```ts
// modules/attendance/usecase/interfaces/attendance-writer.interface.ts
export interface AttendanceWriter {
  saveApproval(attendance: Attendance): Promise<void>
}

// modules/attendance/usecase/approve-attendance.usecase.ts
export function createApproveAttendance(writer: AttendanceWriter) {
  return async (attendance: Attendance): Promise<void> => {
    // business rules go here
    await writer.saveApproval(attendance)
  }
}

// main.ts
const repository = createAttendanceRepository(database)
const approveAttendance = createApproveAttendance(repository)
const handler = createApproveAttendanceHandler(approveAttendance)
```

TypeScript interfaces disappear at runtime. If a DI container is chosen later, it will need a token or an abstract class.

## Naming

- `camelCase` for values and functions, `PascalCase` for types and classes.
- English `kebab-case` filenames with a role suffix: `.handler.ts`, `.routes.ts`, `.usecase.ts`, `.interface.ts`, `.repository.ts`, `.model.ts`, `.dto.ts`.
- English identifiers, comments, test names and logs.
- Don't sort route or middleware registration. Their order changes behaviour.

## API rules

- Resource-style REST under `/api/v1/`, with plural `kebab-case` paths.
- Every route, including `GET /api/v1/health`, uses the same prefix. Register each module's routes with `prefix: '/api/v1'` in `app.ts`.
- JSON fields and query parameters use `snake_case`.
- Define request and response DTOs. Never return database rows directly.
- The handler checks shape and format. The usecase checks business rules. Database constraints protect stored data.
- Errors use RFC 9457 Problem Details (`application/problem+json`) with a stable `code`.
- Status codes: 400 malformed, 401 not signed in, 403 not allowed, 404 not found, 409 conflict, 422 invalid meaning, 429 rate limit, 500 unexpected. 201 for created, 204 with no body.
- Paginated lists return `data` and `metadata`. Offset: `limit`, `offset`, `total_data`. Cursor: `limit`, `has_more`, `next_cursor`. Limit has a default and a maximum, and the order is deterministic.
- Keep a validated OpenAPI document once there are resource endpoints.
- Make retries safe where a repeat would duplicate a business effect.

## Database

- This service is the only user of its database, so migrations live in this repo. The folder depends on the migration tool, which is not chosen yet.
- `snake_case` for tables, columns, indexes and constraints.
- Parameterized queries only.
- No unbounded reads and no N+1 queries. Add indexes for real access patterns.
- Store money as whole numbers.

## Errors and logs

- Separate expected business errors from unexpected failures.
- Keep the original cause. Never swallow an error silently.
- Use structured logs with a severity level, and a request ID when there is one.

## Security

- No secrets in source control, logs or error responses. No SQL or stack traces in responses.
- Validate all outside input.
- Give database users only the access they need.
- Protected actions need authentication and a server-side permission check.
- Fake data only.

## Tests

- Test business rules, important failures, database behaviour and the HTTP contract.
- Assert observable behaviour. Keep tests isolated and repeatable.
- No coverage target.

## Running

- A fresh clone must start with one command, without copying or editing a file first. Local-only defaults are fine; real secrets are not.
- Settings come from `.env` at the project root (committed local defaults: `APP_PORT`, `APP_HOST`). Personal overrides go in `.env.local`, which is git-ignored. Real environment variables win over both files.
- Commands: `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm run format`, `npm run format:check`.

## Source

Adapted from the BE Code Convention v1.1 (a private Notion page). Where this file differs (the `drivers/` and `config/` folders), this file wins for this project. Ask me when a rule is unclear.
