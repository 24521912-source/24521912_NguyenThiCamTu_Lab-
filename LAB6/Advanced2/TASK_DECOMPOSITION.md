Task Decomposition: Lab 6, Bonus Homework 2 (Polyglot DB)

Revision: Draft 1, written before the repository check. File paths, reused code, authentication provider and package versions must be confirmed before T01 starts.

All paths are relative to the lab root folder. All npm scripts named below are created in T01.

Data ownership
Store	Owns
PostgreSQL (Prisma)	Users, roles, user_roles, moderation audit events
MongoDB 8 (Mongoose)	Posts, reels, streak feed entries, change stream resume token
Proposed permission matrix
Operation	member	moderator	admin
Read feed	Yes	Yes	Yes
Create content, edit own content	Yes	Yes	Yes
Hide or restore any content	No	Yes	Yes
Read moderation audit events	No	Yes	Yes
Assign or revoke roles	No	No	Yes

Unauthenticated requests receive 401. Authenticated users without the permission receive 403.

Summary
ID	Objective	Status
T01	Project baseline and tooling	Completed
T02	Local PostgreSQL and MongoDB replica set	Completed
T03	Relational schema, migrations and seed	Completed
T04	Append-only database privileges	Completed
T05	Authentication and RBAC middleware	Completed
T06	Audited role administration	Completed
T07	MongoDB models and indexes	Completed
T08	Content API with deduplication	Completed
T09	Cross-database moderation and reconciliation	Completed
T10	Change Streams to Pusher	Completed
T11	Live feed client and end-to-end checks	Completed
T12	Final verification and documentation	Completed
T01: Project baseline and tooling
Objective: Provide a strict TypeScript Express 5 application with validated environment, safe async errors and graceful shutdown.
Affected files: package.json, tsconfig.json, eslint.config.mjs, vitest.config.ts, .gitignore, .env.example, src/app.ts, src/server.ts, src/config/env.ts, src/http/errors.ts, src/lifecycle/shutdown.ts, tests/unit/app.test.ts, Project_rules.md, AGENTS.md, AI_FAILURE_AUDIT.md, TASK_DECOMPOSITION.md
Prerequisites: Repository check completed; lab folder chosen.
Acceptance criteria:
Strict mode is enabled and environment values are validated with Zod.
Errors return safe JSON without stack traces.
.env files, dependencies and build output are ignored by Git.
No nested Git repository is created.
Verification: npm run typecheck, npm run lint, npm test, npm run build
Status: Completed
Verification notes: typecheck, lint, test (4 tests) and build pass; the compiled server answered /api/health and a JSON 404. Confirmed before starting: the project is a new, isolated package in LAB6/Advanced2 with paths relative to it; Firebase Authentication is the identity provider, as in Advanced1, whose error handling, environment parsing and Vitest launcher are reused. Express 5 and Zod 4 are installed here. Prisma stays on 7.10, because version 8 no longer has the validate, migrate dev and db seed commands of this plan. Mongoose is added in T02. AGENTS.md is kept locally and is not committed, as the repository owner prefers. tsconfig.build.json and scripts/vitest.mjs were added to the listed files.
Commit: chore: scaffold strict Express service for polyglot lab
T02: Local PostgreSQL and MongoDB replica set
Objective: Run both databases locally, with separate development and test databases.
Affected files: compose.yaml, .env.example, src/db/prismaClient.ts (added after T03 generation), src/db/mongo.ts, scripts/check-services.ts, package.json
Prerequisites: T01; Docker Desktop or existing local installations.
Acceptance criteria:
MongoDB 8 reports an initialized replica set.
Existing databases and volumes are not removed or reset.
MongoDB connects once, reports connection errors and closes on shutdown.
Verification: docker compose up -d, docker compose ps, npm run check:services
Status: Completed
Verification notes: npm run check:services reports PostgreSQL 18.3 and MongoDB 8.2.6 as primary of replica set rs0; typecheck, lint, test and build pass. The server connects before it listens, closes the connection on SIGINT, and an unreachable MongoDB rejects after ten seconds. Not verified: docker compose up and docker compose ps, because the Docker engine on this machine answers every request with HTTP 500; only docker compose config was run. The databases run from local binaries instead, through the added scripts/local-db.ts (npm run db:local), on ports 5532 and 27117 with their data in the ignored .data folder. The PostgreSQL service already installed on port 5432 is not used. Mongoose 9 is used because npm audit reports three critical advisories for the MongoDB driver of Mongoose 8, and the rules here do not fix a Mongoose version. The separate test databases are created by the migration in T03 (PostgreSQL) and on first use (MongoDB).
Commit: chore: add local PostgreSQL and MongoDB replica set
T03: Relational schema, migrations and seed
Objective: Model normalized identity, roles and audit events with Prisma.
Affected files: prisma/schema.prisma, prisma.config.ts (if the Prisma version uses it), prisma/migrations/, prisma/seed.ts, src/db/prismaClient.ts, tests/integration/schema.test.ts
Prerequisites: T02.
Acceptance criteria:
user_roles has a composite primary key and indexed foreign keys.
External identity and role name are unique.
The audit table has event ID, operation ID, event type, actor, action, target, timestamp and non-sensitive context.
A composite index exists on (target_id, action_timestamp).
Audit rows have no cascading foreign keys.
Seed data is synthetic and safe to run twice.
Verification: npx prisma validate, npx prisma migrate dev, npx prisma db seed, npm run test:integration
Status: Completed
Verification notes: prisma validate, migrate dev and db seed pass on the development database; test:integration (5 tests) applies the same migration to polyglot_test, runs the seed twice and checks keys, indexes, foreign keys and constraints in the PostgreSQL catalogs. typecheck, lint, test and build pass. Decisions: the event ID is "<operation_id>:attempt" or "<operation_id>:outcome", so the primary key allows one attempt and one outcome per operation (a CHECK constraint enforces the format); a sequence number orders decisions without relying on clocks; the actor reference uses RESTRICT, so a user with audit history cannot be deleted. Prisma 7.10.1 reads prisma.config.ts. npm audit reported 4 high advisories in the Prisma command-line tool (effect, mysql2); T04 overrides both packages with patched versions.
Commit: feat(db): add identity, role and audit schema
T04: Append-only database privileges
Objective: Separate the migration role from the restricted runtime role.
Affected files: prisma/migrations/<timestamp>_runtime_grants/migration.sql, scripts/create-runtime-role.sql, .env.example, tests/integration/auditPrivileges.test.ts
Prerequisites: T03; local administrative access to PostgreSQL.
Acceptance criteria:
The runtime role can select and insert audit events.
UPDATE, DELETE and TRUNCATE on the audit table fail for the runtime role.
The runtime role does not own the table and cannot change the schema.
No password is stored in a committed file.
Documentation states that administrators can still alter audit data.
Verification: npx prisma migrate deploy, npm run test:integration
Status: Completed
Verification notes: migrate deploy and test:integration (17 tests) pass; the privilege tests connect as polyglot_app. PostgreSQL refuses it UPDATE, DELETE, TRUNCATE, ALTER, DROP, CREATE TABLE and SET ROLE with error 42501, a GRANT to itself changes nothing, and it owns no table. npm run db:role creates the role with the password from DATABASE_URL; no committed file contains one. The migrations need the role first, so npm run db:setup runs role, migrations and seed in that order. This protects the log from the application only: the owner role and any PostgreSQL administrator can still change or delete audit rows (also stated in README.md in T12). The advisories noted in T03 are resolved by overriding effect and mysql2 with patched versions; npm audit reports none.
Commit: feat(db): enforce append-only audit privileges
T05: Authentication and RBAC middleware
Objective: Verify identity first, then authorize using roles stored in PostgreSQL.
Affected files: src/auth/tokenVerifier.ts, src/auth/authenticate.ts, src/auth/permissions.ts, src/auth/authorize.ts, src/identity/userRepository.ts, src/routes/me.ts, src/app.ts, tests/unit/permissions.test.ts, tests/integration/auth.test.ts
Prerequisites: T03; authentication provider confirmed.
Acceptance criteria:
Identity comes only from a verified token.
Roles come only from PostgreSQL.
401 and 403 cases are tested for every permission.
There is no hardcoded administrator bypass.
A test verifier cannot be enabled in production.
Verification: npm test, npm run test:integration
Status: Completed
Verification notes: test (12 tests), test:integration (46 tests), typecheck, lint and build pass. Every permission is tested with a missing token, a forged token, a user without roles and each of the three roles, against real role rows in PostgreSQL. Firebase Authentication is confirmed as the provider: the real Admin SDK rejects malformed, unsigned and expired tokens in the unit tests, and the compiled server answered 401 with the configured project. The verifier is a parameter of createApp that server.ts always fills with Firebase; no setting can select the test verifier, and the Auth Emulator is refused unless the project ID starts with demo-. A new identity is registered as a member on its first request. A valid token from the live Firebase project is not tested in this task.
Commit: feat(auth): enforce server-side role permissions
T06: Audited role administration
Objective: Let admins assign and revoke roles with an audit event in the same transaction.
Affected files: src/identity/roleService.ts, src/audit/auditRepository.ts, src/routes/admin.ts, src/app.ts, tests/integration/roleAdmin.test.ts
Prerequisites: T04, T05.
Acceptance criteria:
The role change and audit event commit or roll back together.
Zod rejects unknown fields, preventing privilege escalation.
Repeated requests with one operation ID do not duplicate changes.
All queries are parameterized.
Verification: npm run typecheck, npm run test:integration
Status: Completed
Verification notes: typecheck, lint, test and build pass; test:integration passes with 57 tests, 11 of them for this task. A forced failure of the audit insert rolls the role change back. Six concurrent requests with one operation ID change the role once and write one event, and repeating an old operation after a newer change does nothing. An operation ID that is reused for a different change gets 409. The API is POST /api/admin/role-changes. All queries go through Prisma, which sends parameters separately. An administrator can revoke their own role; npm run db:seed with BOOTSTRAP_ADMIN_UID restores one, and that bootstrap step is not audited.
Commit: feat(admin): add audited role assignment
T07: MongoDB models and indexes
Objective: Define typed Post, Reel and StreakEntry collections.
Affected files: src/content/models/post.ts, src/content/models/reel.ts, src/content/models/streakEntry.ts, src/content/schemas.ts, tests/integration/contentIndexes.test.ts
Prerequisites: T02.
Acceptance criteria:
Each collection has a descending createdAt index.
Each has a unique compound index on (authorId, clientRequestId).
authorId refers to the stable PostgreSQL user ID.
Indexes are confirmed against the real database.
Verification: npm run typecheck, npm run test:integration
Status: Completed
Verification notes: typecheck, lint, test and build pass; test:integration passes with 66 tests, 9 of them for this task. The indexes are read back from the real MongoDB 8.2.6, and the unique index refuses a second document for one author and request ID. The server listens only after the indexes exist. Each kind has its own collection (posts, reels, streaks). The shared fields and indexes are in src/content/models/base.ts, and src/content/models/index.ts maps the kinds to their models; both files were added to the listed ones.
Commit: feat(content): add indexed MongoDB feed models
T08: Content API with deduplication
Objective: Create, read and edit social content stored only in MongoDB.
Affected files: src/content/contentRepository.ts, src/content/contentService.ts, src/routes/content.ts, src/app.ts, tests/integration/content.test.ts
Prerequisites: T05, T07.
Acceptance criteria:
The author is taken from the authenticated user, never from the request body.
A retried clientRequestId returns the original document.
Members cannot edit another user's content.
No content document is copied into PostgreSQL.
Verification: npm test, npm run test:integration
Status: Completed
Verification notes: typecheck, lint, test and build pass; test:integration passes with 82 tests, 16 of them for this task. Ten concurrent requests with one clientRequestId store one document and return the same ID (201 once, 200 nine times). The author always comes from the authenticated user, and authorId in a body is refused with 400. Moderators and administrators cannot edit content of others either. PostgreSQL contains only the identity and audit tables. The endpoints are POST /api/content/:kind and GET or PATCH /api/content/:kind/:id for posts, reels and streaks; the merged feed list follows in T11. A repeated clientRequestId returns the stored document even if its text differs.
Commit: feat(content): add idempotent content endpoints
T09: Cross-database moderation and reconciliation
Objective: Hide or restore content while keeping a reliable link to the audit log.
Affected files: src/moderation/moderationService.ts, src/moderation/reconcile.ts, src/routes/moderation.ts, scripts/reconcile-moderation.ts, content models, tests/integration/moderation.test.ts
Prerequisites: T06, T08.
Acceptance criteria:
An "attempted" event is appended before the MongoDB write, then a "completed" or "failed" event.
A stable operation ID links the events and the MongoDB change.
A simulated failure between the two databases is recovered by retry or reconciliation.
Reconciliation is safe to run repeatedly and never updates audit rows.
A stale operation cannot overwrite a newer moderation decision.
Verification: npm run test:integration, npm run reconcile
Status: Completed
Verification notes: typecheck, lint, test and build pass; test:integration passes with 92 tests, 10 of them for this task. npm run reconcile completed one interrupted operation in the test databases, and a second run found nothing to do. The failure tests simulate the two gaps: the MongoDB write fails after the attempt, and the outcome cannot be written after the MongoDB change. Both are injected errors, not a stopped server. The request then answers 503 and the operation is finished by a retry or by the reconciliation. The audit sequence number is part of the MongoDB update filter, so a stale operation ends as failed with the reason superseded. There is no transaction across the databases, and a superseded entry only means that a newer decision was in force when the operation was finished. The sequence must keep growing: if PostgreSQL is restored from an older backup than MongoDB, new decisions can be refused as superseded. Moderation reasons are fixed codes, so no free text enters the log. The test databases are now dropped and created again before every integration run.
Commit: feat(moderation): link content actions to audit events
T10: Change Streams to Pusher
Objective: Publish validated MongoDB changes to a Pusher channel.
Affected files: src/realtime/changeStream.ts, src/realtime/eventSchema.ts, src/realtime/publisher.ts, src/realtime/resumeTokenStore.ts, src/server.ts, .env.example, tests/integration/changeStream.test.ts
Prerequisites: T08, T09; Pusher application for live checks.
Acceptance criteria:
Only one listener runs per process.
The stream resumes after a restart or reconnection and closes on shutdown.
Events carry a stable ID and contain no private fields.
Hidden content is removed from the feed.
A resume token is saved only after successful publishing.
Verification: npm test, npm run test:integration
Status: Completed
Verification notes: typecheck, lint, test (13 tests) and build pass; test:integration passes with 101 tests, 9 of them for this task, in two runs. The Change Stream is real in these tests; the Pusher service is replaced by a list of sent events, so delivery through Pusher is not verified here. Verified against MongoDB: insert, hide, restore and delete events, one listener per process, resuming after a restart and after a killed cursor, and repeating an event with the same ID after a failed publish while the position stays unsaved. Losing the oplog history is only simulated, because the local oplog is too young. The tests found two defects before the commit: the first start repeated the latest existing write, because the start time is inclusive, and a document without dates raised a TypeError that was not treated as invalid and blocked the stream. Delivery is at least once; with several server processes each one publishes every event, and clients merge by ID. src/routes/realtime.ts was added, because the feed channel is private and needs feed:read.
Commit: feat(realtime): publish change stream events to Pusher
T11: Live feed client and end-to-end checks
Objective: Show the feed and apply live events without duplicates.
Affected files: public/index.html, public/feed.js or the existing client, src/routes/feed.ts, playwright.config.ts, tests/e2e/feed.spec.ts
Prerequisites: T10.
Acceptance criteria:
The initial feed loads from the API.
Entries are merged by ID, so repeated events do not duplicate them.
Only the public Pusher key and cluster reach the browser.
User content is rendered as text, not HTML.
Mocked publisher tests are labelled as mocks.
Verification: npx playwright install chromium, npm run test:e2e
Status: Completed
Verification notes: test:e2e (7 tests in Chromium), test (18), test:integration (103), typecheck, lint and build pass. The browser tests use the real application, both real databases, a real Change Stream, the Firebase Auth Emulator and the real pusher-js client. The Pusher service is a mock (tests/e2e/mockPusher.ts), and the tests that depend on it say so in their names; delivery through real Pusher is not verified in this task. Covered: loading the feed, a live entry, a repeated event, hiding and restoring on an open page, catching up after a lost connection, content rendered as text and a configuration without the secret. The client is plain HTML and JavaScript without a build step. It signs in through the Firebase REST API and keeps the token in memory, so a reload asks for the password again. The page can only create posts; reels, streaks and moderation are available through the API.
Commit: feat(feed): render deduplicated live updates
T12: Final verification and documentation
Objective: Verify the whole lab and record remaining limitations.
Affected files: README.md, AI_FAILURE_AUDIT.md, TASK_DECOMPOSITION.md
Prerequisites: T01 to T11.
Acceptance criteria:
Typecheck, lint, tests, build and end-to-end checks pass.
A real MongoDB write appears in the feed through Pusher, or this is recorded as unverified.
Setup, migration and seed steps work without exposing credentials.
Audit entries describe only real incidents.
Verification: npm run typecheck, npm run lint, npm test, npm run build, npm run test:integration, npm run test:e2e
Status: Completed
Verification notes: typecheck, lint, test (18), build, test:integration (103) and test:e2e (7) pass; npm audit reports no vulnerabilities. Setup, migration and seed also passed from a clean checkout of the committed files into a database that did not exist yet. That run found two defects, fixed in this task: npm run db:role needed an existing database, and npm run db:local ended silently with code 0 when mongod stopped, leaving PostgreSQL running. mongod had stopped once by itself during the session; the cause is unknown, because the script kept no log. Not verified, and listed in README.md: delivery of a MongoDB write through the real Pusher service (the browser tests use a mock), sign-in with a live Firebase account, and docker compose up. AI_FAILURE_AUDIT.md contains only the template; its entries are written by the repository owner.
Commit: docs: record verification results and limitations

Out of scope: Redis rate limiting for /api/v2/media/sign is optional and is not planned.