# Task Decomposition — Lab 5, Exercise 2.2

## Objective

Build a real-time messaging backend using Express 5, Mongoose 8, MongoDB Change Streams, Firebase Admin authentication and Pusher.

## Implementation Contracts

- POST /api/messages creates an authenticated message.
- The request body contains roomId and text.
- Sender identity comes from a verified Firebase ID token.
- The server assigns the default role.
- Successful creation returns HTTP 201.
- Invalid input returns HTTP 400.
- Missing or invalid credentials return HTTP 401.
- Unexpected server failures return HTTP 500.
- Only the Change Stream broadcasts inserted messages.
- Channel: `room-${roomId}`.
- Event: `chat-message`.
- Payload: `_id`, `text`, `senderName`, `createdAt`.
- Message IDs are serialized as strings.
- Demo rooms are public; private-room authorization is outside the current scope.

## Task Checklist

| ID | Task | Status |
|---|---|---|
| T01 | Environment inspection and documentation | DONE |
| T02 | Backend initialization and configuration | DONE |
| T03 | MongoDB replica set and database connection | DONE |
| T04 | Message model and validation | DONE |
| T05 | Firebase Admin and authentication middleware | TODO |
| T06 | Protected message creation API | TODO |
| T07 | Pusher broadcasting service | TODO |
| T08 | Insert-only MongoDB Change Stream | TODO |
| T09 | Application startup and graceful shutdown | TODO |
| T10 | Real integration and room isolation tests | TODO |
| T11 | Final verification and documentation | TODO |

## T01 — Environment Inspection and Documentation

- Prerequisites: Existing repository and exercise directory.
- Files: Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md.
- Acceptance: Inspect Node.js, npm, Git and available database tools.
- Environment: Node.js 24.14.0, npm 11.9.0, Windows PowerShell.
- Database: No running local MongoDB instance detected. Docker CLI is available.
- Verification: git status -sb, node -v, npm -v, docker version.
- Commit: `docs(ex2.2): define project rules and task decomposition`

## T02 — Backend Initialization and Configuration

- Prerequisites: T01.
- Files: package.json, package-lock.json, .gitignore, .env.example, src/app.js, src/config/env.js, test/.
- Contract: Use Express 5, Mongoose 8 and a testable application structure.
- Acceptance: Dependencies installed, configuration validated and secrets ignored.
- Edge cases: Missing configuration and malformed environment values.
- Verification: npm test.
- Commit: `chore(ex2.2): initialize backend and environment configuration`

## T03 — MongoDB Replica Set and Database Connection

- Prerequisites: T02 and a supported MongoDB deployment.
- Files: compose.yaml, .env.example, src/config/database.js, test/database.test.js.
- Contract: Connect through modern Mongoose APIs using environment variables.
- Contract: `connectDatabase(uri)` runs the `hello` command and rejects deployments without `setName` (replica set) or `msg: 'isdbgrid'` (mongos), then disconnects.
- Deployment: Single-node replica set `rs0` in Docker, bound to `127.0.0.1:27019` only. The healthcheck initiates the replica set on first start.
- Note: Host port 27018 was already allocated by another local project container, so this exercise uses 27019.
- Acceptance: MongoDB replica set is available and writable.
- Edge cases: Connection failure and unsupported standalone deployment.
- Verification: `docker compose up -d --wait`, `docker exec ex22-mongodb mongosh --port 27019 --quiet --eval "db.hello().setName"`, `npm test`.
- Real check: Set `MONGODB_TEST_URI` and run `npm test`; the test opens and closes a real change stream on the test database without writing data.
- Status: DONE
- Commit: `feat(ex2.2): configure MongoDB replica set and connection`

## T04 — Message Model and Validation

- Prerequisites: T03.
- Files: src/models/message.js, test/message.test.js.
- Contract: Define roomId, senderUid, senderName, role, text and automatic timestamps.
- Implementation choices (not lecturer-mandated):
  - `roomId`: required, trimmed, 1-64 characters matching `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`, so `room-${roomId}` is always a valid Pusher channel name.
  - `senderUid`: required, trimmed, at most 128 characters (Firebase UID limit).
  - `senderName`: required, trimmed, at most 100 characters.
  - `role`: required, trimmed, at most 32 characters, server default `member`. No role enum is defined because the lecture does not specify one.
  - `text`: required, trimmed, at most 2000 characters; whitespace-only text is rejected.
  - `timestamps: true` adds `createdAt` and `updatedAt`; MongoDB's ObjectId `_id` is kept as the stable message ID.
  - No extra index: the exercise has no read endpoint that would justify one.
- Shared constants: `ROOM_ID_PATTERN`, `DEFAULT_ROLE` and `MESSAGE_LIMITS` are exported for request validation in T06.
- Acceptance: Valid messages pass validation; invalid messages are rejected.
- Edge cases: Empty text, invalid room IDs, missing fields and invalid roles.
- Verification: npm test (schema tests use `validateSync()` without a database connection).
- Status: DONE
- Commit: `feat(ex2.2): implement validated message model`

## T05 — Firebase Authentication

- Prerequisites: T02.
- Files: src/config/firebase.js, src/middleware/auth.js, test/auth.test.js.
- Contract: Verify Bearer tokens using Firebase Admin and attach trusted identity.
- Acceptance: Valid tokens pass; missing and invalid tokens return 401.
- Edge cases: Malformed authorization headers and verification failures.
- Verification: npm test.
- Commit: `feat(ex2.2): implement Firebase token verification middleware`

## T06 — Protected Message API

- Prerequisites: T04 and T05.
- Files: src/routes/messages.js, src/app.js, test/messages.test.js.
- Contract: Authenticate, validate and persist messages without broadcasting directly.
- Acceptance: Valid authenticated requests return 201.
- Edge cases: Invalid input, unauthorized access, identity spoofing, privileged role spoofing and database errors.
- Verification: npm test.
- Commit: `feat(ex2.2): implement protected message creation API`

## T07 — Pusher Broadcasting Service

- Prerequisites: T02 and T04.
- Files: src/config/pusher.js, src/services/broadcast.js, test/broadcast.test.js.
- Contract: Broadcast the required payload to the corresponding room channel.
- Acceptance: Correct channel, event name and stable string document ID.
- Edge cases: Invalid documents and Pusher failures.
- Verification: npm test with mocked Pusher.
- Commit: `feat(ex2.2): implement room-scoped Pusher broadcasting`

## T08 — MongoDB Change Stream

- Prerequisites: T03 and T07.
- Files: src/changeStream.js, test/changeStream.test.js.
- Contract: Watch insert operations and broadcast change.fullDocument.
- Acceptance: One managed watcher handles new message insertions.
- Edge cases: Missing fullDocument, repeated initialization and broadcast rejection.
- Verification: npm test and real database insertion.
- Commit: `feat(ex2.2): broadcast message insertions using change streams`

## T09 — Lifecycle Management

- Prerequisites: T06 and T08.
- Files: src/server.js, src/changeStream.js, test/lifecycle.test.js.
- Contract: Initialize required services before accepting requests and release resources on shutdown.
- Acceptance: No duplicate watchers or uncontrolled retry loops.
- Edge cases: Startup failure, stream errors and repeated shutdown calls.
- Verification: npm test and manual shutdown check.
- Commit: `feat(ex2.2): manage server and change stream lifecycle`

## T10 — Real Integration Testing

- Prerequisites: T09 and valid external service configuration.
- Files: test/integration/, integration documentation.
- Contract: Verify actual MongoDB, Firebase and Pusher behavior.
- Acceptance: Successful authenticated insertion triggers the expected room event.
- Edge cases: Room isolation, duplicate broadcasts and unauthorized requests.
- Verification: Automated integration tests and Pusher dashboard inspection.
- Commit: `test(ex2.2): verify realtime delivery and room isolation`

## T11 — Final Verification

- Prerequisites: T10.
- Files: README.md, TASK_DECOMPOSITION.md and relevant audit entries.
- Contract: Document setup, API behavior, architecture and actual verification results.
- Acceptance: Required tests pass and known limitations are documented.
- Verification: npm test, git diff --check and git status -sb.
- Commit: `docs(ex2.2): complete final verification and documentation`

## Definition of Done

- All required backend features are implemented.
- Automated tests and real integration checks are completed.
- Credentials are excluded from version control.
- Each completed task has an atomic Git commit.
- AI failure audit entries reflect actual incidents only.
- Unverified integration checks are reported as pending.