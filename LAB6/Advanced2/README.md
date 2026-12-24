# Polyglot Feed

Lab 6, Advanced A2: a dual-database bridge between PostgreSQL and MongoDB.

A small social feed that keeps each kind of data where it fits. PostgreSQL holds identities, roles and an append-only audit log. MongoDB holds posts, reels and losing-streak entries, and its Change Stream feeds the live page through Pusher.

| Store | Owns |
| --- | --- |
| PostgreSQL 18, Prisma 7 | `users`, `roles`, `user_roles`, `moderation_audit_events` |
| MongoDB 8, Mongoose 9 | `posts`, `reels`, `streaks`, and the position of the Change Stream |

**Stack:** Express 5, strict TypeScript, Zod 4, Firebase Admin, Pusher, Vitest, Playwright. The page is plain HTML and JavaScript.

## Setup

Requirements: Node.js 24 and a Firebase project with email/password sign-in. Pusher Channels is optional.

```bash
npm install
cp .env.example .env      # then fill in your own values
```

Choose two different database passwords in `.env`. `POSTGRES_PASSWORD` and `MIGRATION_DATABASE_URL` share the owner password, and `DATABASE_URL` holds the password of the application role. The scripts read them from there and never print them.

Start both databases in one of two ways:

| Way | Command | Notes |
| --- | --- | --- |
| Docker | `docker compose up -d` | See [Limitations](#limitations): not run on the development machine |
| Installed PostgreSQL | `npm run db:local` | Set `POSTGRES_BIN` if `initdb` is not on the PATH. Downloads MongoDB on the first run and stays open until Ctrl+C |

Both use ports 5532 and 27117, so servers on the default ports are not affected. Then prepare the database and start the application:

```bash
npm run check:services    # both databases answer, MongoDB is a replica set
npm run db:setup          # application role, migrations, seed
npm run dev               # http://127.0.0.1:4400
```

The page has no registration form; create the accounts in the Firebase console. Everyone starts as a `member`. To get the first administrator, put your Firebase UID into `BOOTSTRAP_ADMIN_UID` and run `npm run db:seed` again. This step is not audited; every later role change is.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Server with reload |
| `npm run build`, `npm start` | Compile, then run the compiled server |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit tests, no database needed |
| `npm run test:integration` | Tests against both running databases |
| `npm run test:e2e` | Browser tests; first run `npx playwright install chromium` |
| `npm run db:role`, `db:migrate`, `db:seed` | The three steps of `db:setup` |
| `npm run reconcile` | Finish interrupted moderation operations |

The integration and browser tests share the databases `polyglot_test` and drop them at the start of each run, so do not run both at once. The development data is not touched.

## API

All routes except `/api/health` and `/api/config` need `Authorization: Bearer <Firebase ID token>`.

| Route | Permission | Purpose |
| --- | --- | --- |
| `GET /api/me` | signed in | Own user ID, roles and permissions |
| `GET /api/feed` | `feed:read` | The 50 newest visible entries |
| `GET /api/content/:kind/:id` | `feed:read` | One entry |
| `POST /api/content/:kind` | `content:write` | Create; `201` new, `200` repeated `clientRequestId` |
| `PATCH /api/content/:kind/:id` | `content:write` | Edit own content |
| `POST /api/moderation/actions` | `content:moderate` | Hide or restore |
| `GET /api/moderation/audit?targetId=` | `audit:read` | Audit events of one target |
| `POST /api/admin/role-changes` | `roles:manage` | Assign or revoke a role |
| `POST /api/realtime/auth` | `feed:read` | Sign the subscription to `private-feed` |

`:kind` is `posts`, `reels` or `streaks`. Errors have the form `{ "error": { "code", "message" } }`.

```jsonc
// POST /api/moderation/actions
{ "operationId": "<new UUID>", "kind": "posts", "targetId": "<content ID>", "action": "hide", "reason": "spam" }

// POST /api/admin/role-changes
{ "operationId": "<new UUID>", "userId": "<user ID>", "role": "moderator", "action": "assign" }
```

## How it works

### Identity and permissions

| Permission | member | moderator | admin |
| --- | --- | --- | --- |
| `feed:read`, `content:write` | yes | yes | yes |
| `content:moderate`, `audit:read` | no | yes | yes |
| `roles:manage` | no | no | yes |

[`authenticate`](src/auth/authenticate.ts) verifies the token (`401`), then [`authorize`](src/auth/authorize.ts) checks the permission (`403`). Roles are read from PostgreSQL on every request, so a revoked role stops working immediately. Request bodies are strict Zod schemas; a field such as `authorId` or `roles` is refused with `400`.

MongoDB documents store the PostgreSQL user ID as `authorId`. MongoDB cannot check this reference, so the server always takes it from the verified user.

### Append-only audit log

The application connects as `polyglot_app`. This role may only `SELECT` and `INSERT` audit events. PostgreSQL itself refuses `UPDATE`, `DELETE`, `TRUNCATE` and any schema change. Migrations use a separate owner role.

This protects the log from the application, not from people with administrative access: the owner and any PostgreSQL administrator can still change it.

A composite index on `(target_id, action_timestamp)` serves the audit query. The event ID is `<operation>:attempt` or `<operation>:outcome`, so the primary key allows one of each per operation. The context contains fixed codes only, no free text.

A role change and its event are in one PostgreSQL transaction.

### Moderation across two databases

There is no transaction that covers both databases. Instead, each operation leaves a trace that can be continued:

1. PostgreSQL: append `attempted`. The row receives the next `sequence` number.
2. MongoDB: set `hidden`, the operation ID and the sequence in one update, only if the stored sequence is lower.
3. PostgreSQL: append `completed` or `failed`.

| Failure | State | Recovery |
| --- | --- | --- |
| Before step 1 is stored | Nothing happened | Send the request again |
| Between 1 and 2 | Attempt without effect; the API answers `503` | Same `operationId` again, or `npm run reconcile` |
| Between 2 and 3 | Content changed, outcome missing | The same; step 2 recognizes its own operation ID |
| A newer decision was made meanwhile | The old sequence no longer matches | Recorded as `failed` with `superseded` |

`npm run reconcile` finishes attempts older than one minute. It only appends events and can be repeated safely. It does not run by itself, so schedule it where the application is operated.

### Live feed

One Change Stream per process watches the three collections with `fullDocument: 'updateLookup'`, maps each change to a public shape and publishes it to the private channel `private-feed`. Hidden or deleted content becomes a `remove` event without its text.

The resume token is saved only after Pusher has accepted the event. After a restart or an outage the stream continues there, so an event can arrive twice but is not left out. The page merges entries by ID, keeps the newest `updatedAt`, and loads the feed again after every reconnect.

## Verification

Results from 24 December 2026 on Windows 11, Node.js 24.14.0, PostgreSQL 18.3 and MongoDB 8.2.6.

| Check | Result |
| --- | --- |
| Typecheck, lint, build | Pass |
| `npm test` | 18 of 18 |
| `npm run test:integration` | 103 of 103 |
| `npm run test:e2e` | 7 of 7 in Chromium |
| Setup from a clean checkout into a new database | Pass, with `db:local` |

| Part | In the tests |
| --- | --- |
| PostgreSQL, its privileges, MongoDB, Change Streams | Real |
| Firebase | Test verifier in the integration tests; real SDK with the local Auth Emulator in the browser tests |
| Pusher | **Mock** service. The client library and the channel signatures are real |
| Failures between the databases, lost oplog history | Injected errors, not stopped servers |

## Limitations

- **Not verified:** delivery through the real Pusher service, and sign-in with an account of a live Firebase project.
- **Not verified:** `docker compose up`. The Docker engine on the development machine did not start; only `docker compose config` was checked.
- If the oplog no longer contains the saved position, the stream continues at the present. Open pages miss the changes in between until they load the feed again.
- With several server processes, each one publishes every event. The page shows entries once, but the number of Pusher messages multiplies.
- A user whose role is revoked keeps an existing live subscription until it reconnects.
- The audit sequence must keep growing. If PostgreSQL is restored from an older backup than MongoDB, new decisions can be refused as `superseded`.
- Repeating a `clientRequestId` returns the stored document even if the new text differs.
- The page can only read the feed and write posts. Reels, streaks, moderation and roles are available through the API.
- The optional Redis rate limit is not implemented.
