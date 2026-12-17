# Vaezryth

Vaezryth is the NestJS backend for Study Hall. The [current build plan](plan/study-hall-idea.md) starts with a quiet, offline task timer and an optional note for next time. The [companion prototype](plan/study-hall-experience.md#talking-to-the-mascot) adds an optional animated study partner and tap-to-talk input. Only text the person confirms is eligible for sync.

## Implementation status

The [24 Study Hall routes](plan/api-stubs.md) run under `/api/v1`. They require a verified device session. The public sample greeting remains at `GET /`. Offline guests keep their work on the device until they link an account and confirm a merge.

### Session provisioning

Sign-in is a separate integration. The product plan leaves the verification method open. After verifying an email, the trusted identity service must create the user, default preferences, account and device in a transaction. For an existing linked user, reuse their account. Issue a cryptographically random 32-byte token encoded as unpadded base64url. Store only the lowercase SHA-256 hex digest of that encoded token in `sessions.token_hash` with the device ID and an expiry. Send the original token to the client over TLS. The client sends `Authorization: Bearer <token>`. Revoking a session or its device takes effect at the next authentication check.

The [test fixture](test/contracts/fixture.ts) demonstrates the database relationships using temporary accounts. No sign-in endpoint or permanent credentials are installed by migrations.

## Project layout

| Location | Responsibility |
| --- | --- |
| `src/main.ts` and `src/app.module.ts` | Start Nest and compose modules |
| `src/root/` | Sample controller, service and module |
| `src/http/` | Application-wide validation and safe error responses |
| `src/study-hall/http/` | Controllers, session guard, error filter and strict input schemas |
| `src/study-hall/application/` | Use cases, merge policy and transaction interfaces |
| `src/study-hall/domain/` | Clock transitions, recorded time and domain types |
| `src/study-hall/persistence/` | Owner-scoped PostgreSQL queries, transactions, sync revisions and retry receipts |
| `src/infrastructure/` | PostgreSQL configuration and migrations, file logging and Observe |
| `test/e2e/` and `test/support/` | HTTP behavior, isolated app fixtures and test-only controllers |
| `test/contracts/` | [API scenarios](test/contracts/README.md) and route matrix |

Keep each feature in its own module. Bind request fields and return HTTP responses in controllers. Put use cases such as starting a sitting in application services. Keep clock calculations independent of Nest and TypeORM. Put database queries in repositories and coordinate atomic writes in the use case. Keep unit tests next to their subjects.

Request logs use one JSON object per line with time, HTTP method, route template and status. The writer copies failures to `errors.log`. Set `REQUEST_LOG_DIR` to change the default `logs/` directory. Configure rotation in the deployment environment. The queue drops entries with a warning when 1,024 writes are pending.

## Run the API

Use Node.js 22.13+ or a recent Node.js 24/26 release, Yarn Classic and PostgreSQL. From the project root run `yarn install`. Copy `.env.example` to `.env` once and set `DB_PASSWORD`. Keep the quotes around passwords containing spaces or `#`. Existing environment variables take precedence.

The template uses `127.0.0.1:5432`, database `vaezryth` and login role `vaezryth`. Create an empty database owned by that role in pgAdmin, or run the following in psql as a PostgreSQL administrator. Enter the same password at the prompt.

```sql
CREATE ROLE vaezryth LOGIN;
\password vaezryth
CREATE DATABASE vaezryth OWNER vaezryth;
```

For an existing role or a different database name, adjust `DB_USER` and `DB_NAME` to match. The role needs permission to create objects in the database's public schema. Use a dedicated development database.

```bash
yarn db:migrate
yarn db:status
yarn start:dev
```

The API listens on `PORT` (default 3000). Nest and the migration CLI share the same connection settings. Startup checks the connection and leaves schema changes to the migration commands. The initial migration creates users, preferences, tasks, sittings and sitting events. The second migration adds linked accounts, devices, sessions, merge previews, receipts, sync and compliments. Reverting it removes that data. Migration commands compile the project first. Run them before starting watch mode.

| Script | What it does |
| --- | --- |
| `yarn db:migrate` | Apply pending migrations |
| `yarn db:status` | List migrations and their applied status |
| `yarn db:revert` | Undo the last migration. Reverting the initial migration drops all five tables and their data. |
| `yarn start` | Compile and run |
| `yarn start:dev` | Run with reload |
| `yarn start:prod` | Run the built app from `dist/` |
| `yarn test` | Unit tests (Vitest) |
| `yarn test:e2e` | End-to-end tests |
| `yarn test:contracts` | HTTP contracts and persistence tests on temporary PostgreSQL (set `PG_BIN` to its bin directory if needed) |
| `yarn test:cov` | Coverage |
| `yarn lint` | Lint `src/` and `test/` |

Production traces, errors, logs, and metrics go to [NestJS Observe](https://observe.nestjs.com) once the app is linked. Until then it sends nothing. Link it with:

```bash
npx @nestjs/observe link
```

Approve the code in the browser. The command writes `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` into `.env`. In production, set those two variables in the environment instead.
