# TASK DECOMPOSITION

## Lab 6 - Bonus Homework 1: Concurrency

### Project Information

- Assignment: Advanced1
- Repository: MSIS207_Practice
- Branch: main
- Working directory: LAB6/Advanced1
- Node.js: v24.14.0
- npm: 11.9.0
- Initial status: Pending
- Total tasks: 12

## Objective

Implement a minimal social feed that remains consistent during
concurrent submissions, unreliable network connections, duplicate
real-time events, and offline mutation replay.

## Scope

- React 19 with strict TypeScript.
- React useOptimistic.
- Express 5 and Mongoose 8.
- Zod runtime validation.
- Verified Firebase Bearer authentication.
- MongoDB-backed idempotency.
- Pusher real-time reconciliation.
- IndexedDB persistent offline queue.
- Vitest integration and unit testing.
- Playwright browser testing.

The implementation must remain isolated within Advanced1.

The selected mutation is text post creation. Media uploads, petition
counters, streak counters, and unrelated mutations are outside scope.

## Technical Decisions

- Generate one clientRequestId per logical submission.
- Preserve the request ID and payload during retries.
- Derive authenticated user identity on the server.
- Enforce a compound unique index on ownerUid and clientRequestId.
- Return HTTP 201 for a new record.
- Return HTTP 200 for an equivalent duplicate request.
- Return HTTP 409 for conflicting payload reuse.
- Publish insertion events only after new persistence succeeds.
- Use a shared reconciliation path for REST and real-time records.
- Store retryable mutations in IndexedDB without credentials.
- Scope persisted operations to the authenticated user.
- Keep confirmed records separate from optimistic state.
- Use deterministic real-time fixtures for automated tests.
- Verify actual Pusher delivery separately.
- Use a real local MongoDB database for concurrency integration tests.

Dependency versions and configuration must be verified before
implementation. Existing authorized service configurations may be
reused locally without exposing secrets.

## Proposed Project Structure

Advanced1/
  src/
    client/
      api/
      auth/
      components/
      hooks/
      offline/
      realtime/
      state/
    server/
      auth/
      config/
      models/
      routes/
      services/
    shared/
  tests/
    unit/
    integration/
  e2e/
  package.json
  package-lock.json
  tsconfig.json
  tsconfig.server.json
  vite.config.ts
  vitest.config.ts
  vitest.integration.config.ts
  playwright.config.ts
  eslint.config.js
  .env.example
  .gitignore
  README.md
  AGENTS.md
  Project_rules.md
  TASK_DECOMPOSITION.md
  AI_FAILURE_AUDIT.md

---

## Progress Tracker

| ID | Task | Status |
|----|------|--------|
| T01 | Establish isolated project foundation | Completed |
| T02 | Define shared mutation contracts | Completed |
| T03 | Implement verified authentication boundary | Completed |
| T04 | Implement atomic MongoDB idempotency | Completed |
| T05 | Expose authorized REST and event publishing | Completed |
| T06 | Implement canonical reconciliation | Completed |
| T07 | Implement optimistic submission interface | Completed |
| T08 | Implement persistent IndexedDB queue | Completed |
| T09 | Implement safe offline replay engine | Completed |
| T10 | Integrate real-time and reconnect lifecycle | Completed |
| T11 | Verify end-to-end concurrency and recovery | Completed |
| T12 | Complete acceptance and technical documentation | Completed |

---

## T01 - Establish Isolated Project Foundation

Status: Completed

Verification notes: typecheck, lint, test (1 smoke test) and build pass. The API answered /api/health directly and through the Vite proxy, and the compiled server also started. Installed: React 19.3.1, Express 5.3.0, Mongoose 8.24.15, Zod 4.6.7, Firebase 13.5.1, Firebase Admin 14.7.0, Pusher 5.3.4, Pusher JS 8.6.0, Vitest 4.1.12, Vite 7.3.8. Rollup is pinned to 4.70.2 because Windows Application Control blocks newer native binaries on this machine. npm audit reports two advisories in the MongoDB driver 6 that Mongoose 8 requires; both concern SRV and OIDC connections, which this project does not use, and the fix needs Mongoose 9.

### Objective

Create an independently testable React 19 and Express 5 application
without modifying earlier Lab 6 exercises.

### Prerequisites

- Existing repository and Advanced1 directory.
- Node.js and npm available.
- Inspect relevant dependency versions and existing service setup.

### Affected Files

- package.json
- package-lock.json
- tsconfig.json
- tsconfig.server.json
- vite.config.ts
- vitest.config.ts
- vitest.integration.config.ts
- eslint.config.js
- index.html
- .gitignore
- .env.example
- src/client/main.tsx
- src/client/App.tsx
- src/server/app.ts
- src/server/index.ts
- tests/unit/smoke.test.ts
- AGENTS.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

### Acceptance Criteria

- React 19 and Express 5 are installed.
- Mongoose 8 and required dependencies are verified.
- TypeScript strict mode is enabled.
- Development, typecheck, lint, test and build scripts exist.
- Client and server start successfully.
- Environment credentials are ignored by Git.
- Existing Project_rules.md is preserved.
- No nested Git repository is created.
- No unrelated assignment files are changed or staged.

### Verification

npm ls --depth=0
npm run typecheck
npm run lint
npm run test
npm run build

### Commit

chore(advanced1): initialize isolated concurrency project

---

## T02 - Define Shared Mutation Contracts

Status: Completed

Verification notes: contracts.test.ts (18 tests), typecheck and lint pass. Request IDs are lower-cased, because two spellings of one UUID would otherwise be two keys in the unique index.

### Objective

Establish validated request, canonical response, real-time event,
and client mutation state contracts.

### Prerequisites

- T01 completed.

### Affected Files

- src/shared/post.schema.ts
- src/shared/mutation.schema.ts
- src/shared/realtime.schema.ts
- tests/unit/contracts.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Request payloads are validated using Zod.
- clientRequestId must be a valid UUID.
- Invalid or empty post content is rejected.
- Server records include stable identity and revision information.
- REST responses and real-time events use compatible schemas.
- Pending, confirmed, retryable and failed states are defined.
- Equivalent payload comparison is deterministic.

### Verification

npm run test -- tests/unit/contracts.test.ts
npm run typecheck
npm run lint

### Commit

feat(contracts): define validated post mutation schemas

---

## T03 - Implement Verified Authentication Boundary

Status: Completed

Verification notes: auth.test.ts (15 tests), typecheck and lint pass. The tests run the real Firebase Admin SDK against rejected tokens; expiry is checked in the SDK's emulator mode with an unsigned token. The server refuses to start in emulator mode unless the project ID starts with demo-. A token issued by a live Firebase project is not verified in this task.

### Objective

Protect mutation and retrieval operations using verified Firebase
Bearer authentication.

### Prerequisites

- T02 completed.
- Authorized Firebase configuration or local Auth Emulator available.

### Affected Files

- src/server/auth/firebase.ts
- src/server/auth/requireAuth.ts
- src/server/auth/auth.types.ts
- src/server/config/env.ts
- tests/unit/auth.test.ts
- .env.example
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Missing and invalid credentials are rejected.
- Authenticated user identity originates from a verified token.
- Client-provided owner identity is not trusted.
- Expired authentication is distinguishable from other failures.
- Credentials and tokens are never committed.
- Test authentication is isolated from production configuration.

### Verification

npm run test -- tests/unit/auth.test.ts
npm run typecheck
npm run lint

### Commit

feat(auth): enforce verified mutation ownership

---

## T04 - Implement Atomic MongoDB Idempotency

Status: Completed

Verification notes: idempotency.test.ts (7 tests) passes against a real mongod 8.2.6 started by mongodb-memory-server; typecheck and lint pass. 25 concurrent equivalent requests produced one record and 25 identical results. The server connects only after Post.init() has built the unique index.

### Objective

Ensure repeated and concurrent submissions produce at most one
database record per authenticated logical request.

### Prerequisites

- T03 completed.
- Real local MongoDB test instance available.

### Affected Files

- src/server/config/database.ts
- src/server/models/Post.ts
- src/server/services/post.service.ts
- src/server/services/post.errors.ts
- tests/integration/idempotency.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- MongoDB enforces a compound unique index on ownerUid and
  clientRequestId.
- The actual index exists before concurrency tests.
- Duplicate-key races are handled correctly.
- Concurrent equivalent requests return the same canonical record.
- Conflicting payload reuse is rejected.
- Ownership is scoped to the authenticated user.
- The database contains only one record per logical request.
- No in-memory lock is used as the primary guarantee.

### Verification

npm run test:integration -- tests/integration/idempotency.test.ts
npm run typecheck
npm run lint

### Commit

feat(persistence): enforce atomic request idempotency

---

## T05 - Expose Authorized REST and Event Publishing

Status: Completed

Verification notes: posts.api.test.ts (17 tests) passes over HTTP against a real mongod; the unit tests, typecheck and lint pass. The publisher is a deterministic fixture; channel signatures come from the real Pusher SDK with placeholder credentials. Delivery through a live Pusher app is not verified in this task.

### Objective

Connect validated HTTP endpoints to atomic persistence and
publish canonical events after successful creation.

### Prerequisites

- T04 completed.
- Pusher configuration available or deterministic test adapter
  explicitly selected.

### Affected Files

- src/server/routes/posts.ts
- src/server/routes/realtime.ts
- src/server/services/realtime.publisher.ts
- src/server/services/pusher.publisher.ts
- src/server/app.ts
- tests/integration/posts.api.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Authorized GET requests retrieve only permitted records.
- New valid POST requests return HTTP 201.
- Equivalent duplicate requests return HTTP 200.
- Conflicting requests return HTTP 409.
- Invalid payloads receive an appropriate validation response.
- Unauthorized requests cannot create or retrieve protected records.
- Canonical insertion events are published after persistence.
- Duplicate requests do not publish additional insertion events.
- Real-time channel authorization protects user-specific data.
- Event publication failures do not create duplicate database writes.

### Verification

npm run test:integration -- tests/integration/posts.api.test.ts
npm run typecheck
npm run lint

### Commit

feat(api): expose idempotent posts and canonical events

---

## T06 - Implement Canonical Reconciliation

Status: Completed

Verification notes: reconcile.test.ts (12 tests), typecheck and lint pass. Every arrival order of three records gives the same feed. The operation schema (src/client/offline/queue.schema.ts) was added here because the state needs its type; persistence follows in T08.

### Objective

Build one deterministic reconciliation mechanism for initial loads,
REST responses and real-time insertion/change events.

### Prerequisites

- T05 completed.

### Affected Files

- src/client/state/post.store.ts
- src/client/state/reconcile.ts
- src/client/state/selectors.ts
- tests/unit/reconcile.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- REST-before-event produces one confirmed record.
- Event-before-REST produces one confirmed record.
- Repeated events do not duplicate records.
- Records are deduplicated by server ID and clientRequestId.
- Pending items reconcile with canonical server records.
- Older revisions cannot overwrite newer canonical data.
- Initial snapshots do not discard newer observed records.
- Confirmed counts are derived from canonical records.

### Verification

npm run test -- tests/unit/reconcile.test.ts
npm run typecheck
npm run lint

### Commit

feat(state): reconcile canonical posts across event orderings

---

## T07 - Implement Optimistic Submission Interface

Status: Completed

Verification notes: submission.test.tsx (11 tests), typecheck, lint and build pass. The tests found one defect before the commit: React keeps an optimistic overlay until all running async actions finish, so a dismissed post came back while another one was still being sent. The state now remembers dismissed request IDs, with a regression test. The UI was tested in jsdom only; browser tests follow in T11.

### Objective

Provide a responsive submission interface using React 19
useOptimistic and explicit mutation states.

### Prerequisites

- T06 completed.

### Affected Files

- src/client/auth/firebase.ts
- src/client/auth/AuthProvider.tsx
- src/client/api/posts.ts
- src/client/hooks/usePosts.ts
- src/client/components/PostComposer.tsx
- src/client/components/PostCard.tsx
- src/client/components/PostFeed.tsx
- src/client/App.tsx
- src/client/styles.css
- tests/unit/submission.test.tsx
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- New submissions appear immediately as pending.
- crypto.randomUUID() runs once per logical action.
- Accidental double clicks cannot start duplicate logical actions.
- Deliberate new submissions remain possible.
- Canonical responses reconcile optimistic records.
- Retryable failures preserve the original identity and payload.
- Permanent failures are visibly marked or rolled back.
- Failed submissions are never presented as confirmed.
- Pending states are accessible to assistive technology.

### Verification

npm run test -- tests/unit/submission.test.tsx
npm run typecheck
npm run lint
npm run build

### Commit

feat(ui): add optimistic post submission lifecycle

---

## T08 - Implement Persistent IndexedDB Queue

Status: Completed

Verification notes: queue.test.ts (7 tests), the full unit suite (66 tests), typecheck and lint pass. IndexedDB is simulated by fake-indexeddb here; a real browser reload is tested in T11. The optimistic action now ends when the operation is stored instead of waiting for the network, because a slow request held back the rollback of other cards. This replaces the dismissed-ID list from T07.

### Objective

Persist unconfirmed mutations across page reloads using IndexedDB.

### Prerequisites

- T07 completed.

### Affected Files

- src/client/offline/database.ts
- src/client/offline/queue.ts
- src/client/offline/queue.schema.ts
- src/client/hooks/usePosts.ts
- src/client/components/PendingSyncBadge.tsx
- src/client/components/PostFeed.tsx
- tests/unit/queue.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Operations persist before the network mutation is attempted.
- Queue entries include request ID, owner, payload, creation time
  and retry state.
- Queue entries survive application reload.
- Bearer tokens and private credentials are never stored.
- Queue entries are scoped to the correct authenticated user.
- Unconfirmed retryable operations remain recoverable.
- Permanent failures are retained as non-replayable failed states.
- An accessible Pending Sync badge displays queued work.

### Verification

npm run test -- tests/unit/queue.test.ts
npm run typecheck
npm run lint

### Commit

feat(offline): persist user-scoped pending mutations

---

## T09 - Implement Safe Offline Replay Engine

Status: Completed

Verification notes: replay.test.ts (15 tests), the full unit suite (81 tests, run three times), typecheck and lint pass. Automatic retries stop after 6 attempts with delays of 1 to 30 seconds plus jitter. Retry moved from the single card to one button next to the Pending Sync badge, because one engine sends the whole queue.

### Objective

Replay persisted operations safely after network recovery without
creating duplicate records or retry loops.

### Prerequisites

- T08 completed.

### Affected Files

- src/client/offline/replay.ts
- src/client/offline/retryPolicy.ts
- src/client/hooks/useOfflineSync.ts
- src/client/api/posts.ts
- src/client/hooks/usePosts.ts
- src/client/components/PendingSyncBadge.tsx
- src/client/App.tsx
- tests/unit/replay.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Replay preserves the original request ID and payload.
- Only one flush runs at a time within a client.
- Automatic retries use bounded exponential backoff.
- Retry limits pause automatic replay without deleting operations.
- Initial application load can trigger synchronization.
- The window online event triggers synchronization.
- Explicit retry is supported.
- Only canonical success removes a queued operation.
- Timeouts after server persistence remain safely retryable.
- Expired authentication pauses replay until a fresh session exists.
- Operations belonging to another user are never replayed.
- Non-retryable failures stop automatic replay.
- Online listeners and retry timers are cleaned up.

### Verification

npm run test -- tests/unit/replay.test.ts
npm run typecheck
npm run lint

### Commit

feat(sync): replay offline mutations with bounded retries

---

## T10 - Integrate Real-Time and Reconnect Lifecycle

Status: Completed

Verification notes: realtime.test.ts (10 tests), the full unit suite (91 tests), typecheck, lint and build pass. The provider connection is a deterministic stand-in for pusher-js; no Pusher application is configured on this machine, so live delivery is not verified. Limitation across tabs: each tab replays the shared queue on its own, so two tabs can send the same request; the unique index keeps one record and the later request gets HTTP 200. A tab whose post was sent by another tab confirms it by an event or by its next snapshot.

### Objective

Synchronize authorized Pusher events with REST and offline replay
while managing connection and subscription lifecycles.

### Prerequisites

- T09 completed.
- Authorized Pusher application configuration or deterministic
  local fixture available.

### Affected Files

- src/client/realtime/pusher.ts
- src/client/realtime/subscribe.ts
- src/client/hooks/useRealtimePosts.ts
- src/client/hooks/usePosts.ts
- src/client/state/reconcile.ts
- src/client/App.tsx
- tests/unit/realtime.test.ts
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Real-time channels require authorized access.
- Incoming event payloads receive Zod runtime validation.
- REST and Pusher use the same reconciliation mechanism.
- An event arriving before the REST response confirms the
  corresponding pending operation.
- Repeated events remain harmless.
- Reconnection triggers canonical state synchronization.
- Account changes clear or isolate previous-user UI state.
- Subscriptions and event handlers are cleaned up.
- Concurrent tabs cannot create duplicate database records.
- Cross-tab replay limitations are documented and tested.

### Verification

npm run test -- tests/unit/realtime.test.ts
npm run typecheck
npm run lint
npm run build

### Commit

feat(realtime): synchronize canonical posts across reconnects

---

## T11 - Verify End-to-End Concurrency and Recovery

Status: Completed

Verification notes: typecheck, lint, test (91 tests), test:integration (26 tests, real mongod), test:e2e (14 tests; 42 of 42 passed with --repeat-each=3) and build pass. The browser tests use the real API, a real mongod, the Firebase Auth Emulator and real Chromium IndexedDB. Pusher is a deterministic local fixture that speaks the Pusher protocol to the real pusher-js client; it does not verify the real provider. An integration test drops the unique index and shows that the same load then creates duplicates. Without a service worker the page cannot load while offline, so the reload test keeps the API unreachable instead of the whole network.

### Objective

Verify complete mutation behavior against a real MongoDB test
instance and controlled Playwright browser scenarios.

### Prerequisites

- T10 completed.
- Local MongoDB test database available.
- Playwright browser installed.
- Authorized test authentication configured.
- Deterministic real-time fixture available.

### Affected Files

- playwright.config.ts
- e2e/fixtures/
- e2e/concurrency.spec.ts
- e2e/reconciliation.spec.ts
- e2e/offline.spec.ts
- e2e/authentication.spec.ts
- tests/integration/concurrency.test.ts
- package.json
- package-lock.json
- .gitignore
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- Concurrent duplicate requests produce one database record.
- Unique index enforcement is verified against MongoDB.
- Conflicting payload reuse returns HTTP 409.
- Protected ownership is verified.
- Double-click submission produces one confirmed UI item.
- REST-before-event and event-before-REST are tested.
- Repeated and out-of-order events are tested.
- Timeout after successful persistence is tested.
- Retrying a committed request does not create another record.
- Permanent rejection is clearly presented in the browser.
- IndexedDB persistence is verified across an actual page reload.
- Controlled offline submission is tested.
- Bringing the browser online replays the original operation.
- Account isolation and authentication expiration are tested.
- Concurrent browser tabs remain database-safe.
- Deterministic fixture results are not presented as real Pusher
  provider verification.

### Verification

npm run typecheck
npm run lint
npm run test
npm run test:integration
npm run test:e2e
npm run build

### Commit

test(concurrency): verify idempotency and offline recovery

---

## T12 - Complete Acceptance and Technical Documentation

Status: Completed

Verification notes: typecheck, lint, test (91), test:integration (26), test:e2e (14) and build pass. The compiled server started with the local configuration and a temporary mongod, served the client and rejected missing and forged tokens. Not verified: delivery through the real Pusher service with several clients (no Pusher application available) and tokens from a live Firebase project. Both are listed as limitations in README.md. AI_FAILURE_AUDIT.md holds only the template; the student writes the entries.

### Objective

Complete final verification, document architecture decisions and
record actual service verification and remaining limitations.

### Prerequisites

- T11 completed.
- Actual test results available.

### Affected Files

- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

### Acceptance Criteria

- Setup instructions describe required local services.
- Supported npm scripts are documented.
- Optimistic submission and reconciliation flows are explained.
- Database uniqueness and duplicate-key handling are explained.
- IndexedDB persistence and authentication isolation are explained.
- Retry and cross-tab behavior are explained.
- Actual verification results are recorded.
- Real Pusher multi-client behavior is verified separately when
  available.
- Unavailable provider verification is identified as a limitation.
- No exactly-once network delivery guarantee is claimed.
- Only genuine AI-related incidents appear in the failure audit.
- All completed tasks have their status updated.
- No secrets or generated artifacts are committed.

### Verification

npm run typecheck
npm run lint
npm run test
npm run test:integration
npm run test:e2e
npm run build
git diff --check
git status -sb

### Commit

docs(advanced1): document verification and consistency guarantees

---

## Definition of Done

The assignment is complete when:

- Optimistic records reconcile with canonical database records.
- Concurrent duplicate requests create only one logical record.
- Duplicate events do not create duplicate UI records.
- Conflicting request reuse is rejected.
- Offline operations survive page reload.
- Replay preserves the original request identity.
- Failed operations never appear as confirmed.
- User authorization is enforced throughout the mutation lifecycle.
- Required automated tests have actual recorded results.
- Provider-specific limitations are disclosed honestly.

## Task Execution Rules

1. Execute tasks in dependency order.
2. Verify the current task before committing.
3. Update its status only after successful verification.
4. Stage only explicit Advanced1 file paths.
5. Preserve unrelated working tree changes.
6. Do not use git add .
7. Do not commit credentials or generated dependencies.
8. Do not fabricate test results or audit incidents.
9. Do not push without explicit approval.