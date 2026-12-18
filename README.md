# ts-etsvc

An expense tracker API. It is the first of eight projects in a learning plan that runs from 30 November 2026 to 31 October 2027.

> **This is a learning repository.** I wrote it to learn TypeScript, PostgreSQL and Docker by building something real. It is not production software. All data is fake, so don't use it to track real money or personal information.

## The learning journey

The plan has 48 weeks: 41 build weeks and 7 flex weeks. It has eight projects, ordered from easiest to hardest. Each project adds a harder kind of problem, and each one ends with a pass test that has to be met before moving on.

| #   | Project                                    | What I learn                                                        | Pass test                                                                                                   |
| --- | ------------------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | Expense tracker API (this repo)            | APIs, data modelling, SQL, Docker Compose, tests                    | A fresh clone starts with one command, the monthly report is correct, and I can draw the tables from memory |
| 2   | Learning tracker                           | Next.js full stack, reading and writing files, scoping, Dockerfiles | I use it for 5 days, and it never damages the curriculum files                                              |
| 3   | Wallet and transfers                       | Transactions, locks, safe retries, login and permissions            | 1,000 transfers at once keep balances correct, and a repeated request moves money once                      |
| 4   | Flash-sale store                           | Indexes, load testing, caching, queues                              | No item is oversold at my load target, shown with before and after numbers                                  |
| 5   | Delivery tracking                          | Live updates, events, location search, observability                | I find a planted fault from my dashboard, and no location update is lost when a service stops               |
| 6   | Clinic front-desk assistant                | Python, AI models, document search, tools, testing AI               | The score on 20 questions improves, and 5 attack questions fail safely. The data is made up.                |
| 7   | Multi-company attendance and leave service | Separating customers' data, CI/CD, Kubernetes, cloud, security      | I deploy from one commit, restore a backup and roll back a bad release                                      |
| 8   | Real-user product                          | Discovery, scoping, building for a real person, demos               | A real person uses it, and I ask them for a commitment                                                      |

## This project

The API tracks accounts, categories and transactions, rejects bad input, and produces a monthly report. Each part is built in order, and a step counts as finished only when its check passes.

### What this project covers

- TypeScript on Node.js, with strict type checking
- A Fastify HTTP API with versioned routes under `/api/v1`
- A layered structure: handlers, use cases and repositories, with dependencies passed in explicitly
- PostgreSQL: tables, constraints, parameterized queries and migrations
- Docker and Docker Compose, so a fresh clone starts with one command
- Tests for business rules, database behaviour and the HTTP contract
- Code quality tools: ESLint, Prettier and the TypeScript compiler
- Stretch goals: a stress test that records speed and errors, and a public deploy protected by an API key

### Roadmap

Each step builds on the one before it. Each has a "Done when" check.

| #   | Step                                   | Week | Done when                                                                |
| --- | -------------------------------------- | ---- | ------------------------------------------------------------------------ |
| 1   | Simple health API                      | 1    | `GET /api/v1/health` returns 200 and the work is committed               |
| 2   | Dockerize it                           | 1    | the container answers                                                    |
| 3   | PostgreSQL and Docker Compose          | 1    | a fresh clone starts with one command; `/api/v1/health` gives 200 or 503 |
| 4   | Tables and migrations                  | 2    | data survives a restart                                                  |
| 5   | Account, category and transaction APIs | 2    | bad input is rejected                                                    |
| 6   | Tests                                  | 2    | one command runs them all                                                |
| 7   | Monthly report                         | 3    | it matches hand totals                                                   |
| 8   | README and demo                        | 3    | the project passes                                                       |
| 9   | Stress test (stretch)                  | 4    | speed and errors are recorded                                            |
| 10  | Protect and deploy (stretch)           | 4    | public `/api/v1/health` works and writes need an API key                 |

**Status:** steps 1 to 6 are done. Accounts and categories have tables, migrations, an API and tests. The monthly report and transactions are next.

## Run

Requires Node.js 24 and npm.

```bash
npm install
docker compose up -d db
npm run migrate
npm run dev
```

With Docker, `docker compose up --build` runs everything in order: the database, the `migrate` job, then the app. Migrations never run inside the app.

In another terminal:

```bash
curl -i http://localhost:3000/api/v1/health
```

Expected: `HTTP/1.1 200 OK` with the body `{"status":"ok"}`.

The port and host come from `.env`. Personal overrides go in `.env.local`, which Git ignores.

## Scripts

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm run dev`          | Starts the server and restarts it on file changes |
| `npm run build`        | Compiles TypeScript to `dist/`                    |
| `npm run typecheck`    | Checks types without writing files                |
| `npm run lint`         | Runs ESLint                                       |
| `npm run format`       | Formats the code with Prettier                    |
| `npm run format:check` | Checks formatting without changing files          |
| `npm run migrate`      | Applies all pending database migrations           |
| `npm run migrate:down` | Undoes the last migration                         |
| `npm test`             | Runs the unit and integration tests               |

## Test

The integration tests need the database. Start it, then run the tests:

```bash
docker compose up -d db
npm test
```

The tests use a separate database, the dev database name with `_test` added (`etsvc_test` with the defaults), so your dev data is never touched. Unit tests run without a database.

## Project layout

```txt
src/
├── app.ts                  # builds the Fastify app and registers routes
├── main.ts                 # starts the server
├── config/                 # reads environment variables
└── modules/
    └── health/
        └── handlers/       # the health route
```

Each later feature gets its own module with handlers, use cases, repositories and models. `CLAUDE.md` holds the architecture rules, naming, API conventions and security notes for this project.

## Notes

- Fake data only. Never put real secrets in this repo.
