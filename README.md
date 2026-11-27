# ts-etsvc

An API that tracks personal expenses. A learning project in TypeScript with PostgreSQL, from 30 Nov to 27 Dec 2026. Fake data only.

> Status: documents only. There is no code to run yet.

## Goals

1. A fresh clone starts with one command.
2. The API stores accounts, categories and transactions, and rejects bad input.
3. Data survives a restart.
4. All tests run with one command.
5. The monthly report matches totals worked out by hand.
6. I can demo the project and explain my choices without notes.

Stretch goals: know how fast it is under load, and run it online safely.

## Requirements

- Docker with Docker Compose
- Node.js
- Git

## Run

`[ADD: the one command, after step 3]`

`[ADD: what you should see when it works]`

## Test

`[ADD: the test command, after step 6]`

## Roadmap

Each step's prerequisites and "Done when" checks are on the [P1 project page](https://app.notion.com/p/424b7959e61281da983bc662b9130606).

| #   | Step                                   | Week | Done when                                                                |
| --- | -------------------------------------- | ---- | ------------------------------------------------------------------------ |
| 1   | Simple `/health` API                   | 1    | it returns 200 and is committed                                          |
| 2   | Dockerize it                           | 1    | the container answers                                                    |
| 3   | PostgreSQL and Docker Compose          | 1    | a fresh clone starts with one command; `/api/v1/health` gives 200 or 503 |
| 4   | Tables and migrations                  | 2    | data survives a restart                                                  |
| 5   | Account, category and transaction APIs | 2    | bad input is rejected                                                    |
| 6   | Tests                                  | 2    | one command runs them all                                                |
| 7   | Monthly report                         | 3    | it matches hand totals                                                   |
| 8   | README and demo                        | 3    | the project passes                                                       |
| 9   | Stress test (stretch)                  | 4    | speed and errors are recorded                                            |
| 10  | Protect and deploy (stretch)           | 4    | public `/health` works and writes need an API key                        |

## Planned structure

Create each folder when you add its first file.

```txt
src/
├── app.ts                    # builds the Fastify instance and registers modules
├── main.ts                   # connects repository → usecase → handler, starts listening
├── modules/
│   ├── health/
│   │   ├── handlers/             # layer 1: HTTP in and out
│   │   ├── usecase/              # layer 2: decisions and business rules
│   │   │   └── interfaces/       # what the usecase needs from the database
│   │   ├── repository/postgres/  # layer 3: writes the queries
│   │   ├── model/                # domain types
│   │   └── utils/                # response shapes and mapping
│   ├── accounts/                 # same layout as health
│   ├── categories/
│   ├── transactions/
│   └── reports/
├── drivers/postgres/         # opens the database connection
└── config/                   # reads environment variables
```

## Tech stack

Decided: TypeScript, Node.js, PostgreSQL, Docker Compose, Fastify, npm.

Not decided yet: database library, migration tool, test runner, linter and formatter, load test tool, host.

## Notes

- [P1 project page: pre-requisites, roadmap and documents](https://app.notion.com/p/424b7959e61281da983bc662b9130606)
- [W1 page: this week's steps](https://app.notion.com/p/424b7959e6128191a961e71d5defedb4)
