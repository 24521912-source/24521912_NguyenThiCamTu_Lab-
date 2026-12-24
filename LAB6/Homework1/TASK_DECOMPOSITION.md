
# TASK DECOMPOSITION

## Project Information

- Project: Lab 6 HW1 - #JusticeForHimassTanVuu Media Social Platform
- Architecture: Full-stack React and Express application
- Total planned tasks: 12
- Total planned commits: 12
- Current progress: 12/12
- Status: Completed

## Technology Stack

- Frontend: React 19, TypeScript, Vite
- Backend: Express 5, TypeScript
- Database: MongoDB, Mongoose 8
- Authentication: Firebase modular SDK and Firebase Admin
- Validation: Zod
- Media storage: Cloudinary signed direct upload
- Realtime communication: Pusher
- Testing: Vitest, Playwright
- Version control: Git

## Development Workflow

1. Implement one task at a time.
2. Verify the task against its acceptance criteria.
3. Resolve errors before proceeding.
4. Record genuine AI failures when applicable.
5. Update the task status.
6. Stage only files related to the current task.
7. Create one meaningful Conventional Commit.
8. Proceed to the next task.

## Progress Tracking

| ID | Task | Status |
|----|------|--------|
| T01 | Project planning and documentation | Completed |
| T02 | Frontend and backend scaffolding | Completed |
| T03 | Shared validation contracts | Completed |
| T04 | Firebase authentication | Completed |
| T05 | Database and feed API | Completed |
| T06 | Stories and evidence feed UI | Completed |
| T07 | Signed media upload API | Completed |
| T08 | Authenticated post creation API | Completed |
| T09 | Direct upload and optimistic UI | Completed |
| T10 | Pusher realtime synchronization | Completed |
| T11 | Automated testing and CI | Completed |
| T12 | Final documentation and verification | Completed |

---

## T01 - Project Planning and Documentation

**Objective**

Establish project requirements, development rules, and the implementation roadmap before writing application code.

**Prerequisites**

- Identify the correct working directory.
- Inspect the current Git repository.
- Preserve existing project files and exercises.

**Affected files**

- TASK_DECOMPOSITION.md
- Project_rules.md
- AGENTS.md
- AI_FAILURE_AUDIT.md

**Acceptance criteria**

- All assignment requirements are documented.
- Twelve implementation tasks are defined.
- Every task has acceptance criteria and a proposed commit.
- Technical rules and security boundaries are documented.
- The AI failure audit contains only an empty template.
- No existing exercises are modified.

**Verification commands**

```powershell
git status -sb
git diff --check
```

**Status:** Completed

**Verification notes:** Documents reviewed against the assignment; `git diff --check` clean; no other exercise changed. `AGENTS.md` is kept as a local agent guide and is not tracked in Git.

**Commit**

```text
docs(project): establish project rules and task decomposition
```

---

## T02 - Frontend and Backend Scaffolding

**Objective**

Create a runnable full-stack project with strict TypeScript and reproducible development commands.

**Prerequisites**

- T01 completed.
- Compatible Node.js and npm versions installed.

**Affected files**

- package.json
- package-lock.json
- .gitignore
- client/
- server/
- client/.env.example
- server/.env.example
- TASK_DECOMPOSITION.md

**Implementation**

- Initialize the React 19 and Vite frontend.
- Configure React createRoot and StrictMode.
- Initialize the Express 5 TypeScript backend.
- Enable strict TypeScript settings.
- Configure development scripts and linting.
- Add a backend health endpoint.
- Ignore environment files and generated artifacts.

**Acceptance criteria**

- Frontend starts successfully.
- Backend starts successfully.
- The health endpoint returns HTTP 200.
- TypeScript strict mode is enabled.
- No explicit any is introduced.
- No real credentials are committed.

**Verification commands**

```powershell
npm install
npm run dev
npm run typecheck
npm run lint
```

**Status:** Completed

**Verification notes:** `npm install`, `npm run typecheck`, `npm run lint` and `npm run build` passed. `npm run dev` started both servers; `GET /api/health` returned HTTP 200 directly and through the Vite proxy.

**Commit**

```text
chore(setup): initialize frontend and backend workspaces
```

---

## T03 - Shared Validation Contracts

**Objective**

Define reusable runtime validation schemas and TypeScript types for frontend, backend, and realtime communication.

**Prerequisites**

- T02 completed.

**Affected files**

- packages/contracts/
- package.json
- package-lock.json
- client/package.json
- server/package.json
- TASK_DECOMPOSITION.md

**Implementation**

- Define the canonical Post schema.
- Define post creation request and response schemas.
- Define media signing request and response schemas.
- Define the realtime post event schema.
- Validate MIME type and file size.
- Derive TypeScript types from Zod schemas.
- Add schema validation tests.

**Acceptance criteria**

- The same contracts are reusable across the application.
- Invalid API payloads are rejected.
- Empty, malformed, or oversized upload requests are rejected.
- The maximum upload size is 5 MiB.
- Only JPEG, PNG, and WebP are accepted.
- Shared types compile without duplication.

**Verification commands**

```powershell
npm run typecheck
npm run test
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (25 contract tests). The compiled server was also checked to load the shared TypeScript package under Node 24.

**Commit**

```text
feat(contracts): define shared Zod schemas and types
```

---

## T04 - Firebase Authentication

**Objective**

Implement client authentication and server-side Firebase ID token verification.

**Prerequisites**

- T03 completed.
- Firebase project configuration available locally.

**Affected files**

- client/src/lib/firebase.ts
- client/src/auth/
- client/src/components/AuthForm.tsx
- server/src/config/firebase.ts
- server/src/middleware/requireAuth.ts
- server/src/tests/auth.test.ts
- client/.env.example
- server/.env.example
- TASK_DECOMPOSITION.md

**Implementation**

- Configure the modular Firebase SDK.
- Implement sign-in and sign-out.
- Implement registration where appropriate.
- Track authentication state using a stable listener.
- Clean up the authentication listener.
- Obtain a current Firebase ID token for protected requests.
- Verify Bearer tokens through Firebase Admin.

**Acceptance criteria**

- Users can sign in and sign out.
- Unauthenticated requests to protected endpoints return HTTP 401.
- Invalid Firebase tokens return HTTP 401.
- Verified identity is available to protected route handlers.
- Event listeners are cleaned up correctly.
- Firebase Admin credentials remain server-side.

**Verification commands**

```powershell
npm run typecheck
npm run test
npm run dev
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (43 tests), and `npm run dev` starts. Sign-in, registration and the listener lifecycle are tested with a mocked client SDK; rejected tokens are tested against the real Firebase Admin SDK. A live sign-in is recorded separately in the README.

**Commit**

```text
feat(auth): implement Firebase authentication and token verification
```

---

## T05 - Database and Feed API

**Objective**

Connect MongoDB and expose an endpoint for retrieving the latest canonical posts.

**Prerequisites**

- T04 completed.
- MongoDB connection available for live verification.

**Affected files**

- server/src/config/database.ts
- server/src/models/Post.ts
- server/src/routes/posts.ts
- server/src/controllers/posts.ts
- server/src/tests/posts.test.ts
- TASK_DECOMPOSITION.md

**Implementation**

- Configure Mongoose 8.
- Define the Post model.
- Enable automatic timestamps.
- Create authorUid and descending createdAt indexes.
- Implement GET /api/v2/posts.
- Return a maximum of 20 latest posts.
- Validate and serialize canonical responses.

**Acceptance criteria**

- The database connects successfully when configured.
- Post records follow the required schema.
- GET /api/v2/posts returns valid canonical posts.
- Posts are ordered from newest to oldest.
- The endpoint handles database errors correctly.

**Verification commands**

```powershell
npm run typecheck
npm run test
npm run dev
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (48 tests; model and feed tests use a real `mongod` started by mongodb-memory-server). The server was also started against a local MongoDB, and stops with a clear message when MongoDB is unreachable. `scripts/vitest.mjs` was added because Vitest fails when the terminal reports a lower-case drive letter.

**Commit**

```text
feat(posts): implement MongoDB model and feed endpoint
```

---

## T06 - Stories and Evidence Feed UI

**Objective**

Build a responsive and accessible interface for stories, evidence posts, and authentication controls.

**Prerequisites**

- T05 completed.

**Affected files**

- client/src/App.tsx
- client/src/components/StoriesCarousel.tsx
- client/src/components/PostCard.tsx
- client/src/components/PostFeed.tsx
- client/src/components/Header.tsx
- client/src/api/posts.ts
- client/src/styles/
- TASK_DECOMPOSITION.md

**Implementation**

- Build a responsive application layout.
- Implement a horizontally scrollable Stories carousel.
- Display typed post cards using stable _id keys.
- Fetch and validate the initial post feed.
- Add loading, empty, and error states.
- Add accessible buttons and keyboard interactions.
- Use neutral, clearly labelled demonstration content.

**Acceptance criteria**

- The interface works on desktop and mobile.
- Stories can be navigated using a keyboard.
- Post cards render valid API responses.
- Interactive controls have accessible labels.
- Focus indicators and readable contrast are provided.
- Loading and error states are visible.

**Verification commands**

```powershell
npm run dev
npm run typecheck
npm run lint
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (55 tests). Checked in Chrome at 1280 px and 360 px with sample posts from MongoDB: no horizontal overflow, all buttons and inputs at least 44 px, stories open and close by keyboard with focus restored, no console warnings from the application.

**Commit**

```text
feat(ui): build accessible stories and evidence feed
```

---

## T07 - Signed Media Upload API

**Objective**

Allow authenticated users to request signed parameters for secure direct media uploads.

**Prerequisites**

- T04 completed.
- T06 completed.
- Media storage provider configured for live verification.

**Affected files**

- server/src/config/storage.ts
- server/src/services/media.ts
- server/src/routes/media.ts
- server/src/controllers/media.ts
- server/src/tests/media.test.ts
- server/.env.example
- TASK_DECOMPOSITION.md

**Implementation**

- Implement POST /api/v2/media/sign.
- Protect the endpoint with Firebase authentication.
- Validate MIME type and declared file size.
- Generate unique server-controlled asset identifiers.
- Bind expected asset identity to the authenticated user.
- Generate signed upload parameters.
- Define suitable provider-side upload constraints.
- Prepare stored asset verification.

**Acceptance criteria**

- Missing or invalid authentication returns HTTP 401.
- Invalid upload metadata returns HTTP 400.
- A valid request returns signed upload parameters.
- Uploaded binary content does not pass through Express.
- Private provider credentials are never exposed.
- Client-declared file metadata is not trusted as proof.

**Verification commands**

```powershell
npm run typecheck
npm run test
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (69 tests). Signatures are produced by the real Cloudinary SDK and compared with an independent SHA-1 calculation. No Cloudinary account was available, so a live upload with these parameters is not verified.

**Commit**

```text
feat(media): implement authenticated signed upload endpoint
```

---

## T08 - Authenticated Post Creation API

**Objective**

Persist authenticated evidence posts only after verifying the uploaded media asset.

**Prerequisites**

- T05 completed.
- T07 completed.

**Affected files**

- server/src/routes/posts.ts
- server/src/controllers/posts.ts
- server/src/services/media.ts
- server/src/models/Post.ts
- server/src/tests/posts.test.ts
- TASK_DECOMPOSITION.md

**Implementation**

- Implement POST /api/v2/posts.
- Validate metadata-only requests with Zod.
- Obtain author identity from verified authentication.
- Verify the uploaded asset with the storage provider.
- Check expected ownership and allowed CDN references.
- Validate actual stored media properties.
- Persist the post with server-controlled timestamps.
- Return the canonical saved post.

**Acceptance criteria**

- Unauthenticated requests return HTTP 401.
- Invalid requests return HTTP 400.
- Unowned or unverified media cannot be persisted.
- Client-supplied author identity is not trusted.
- Valid requests create a canonical database record.
- Error responses do not expose sensitive information.

**Verification commands**

```powershell
npm run typecheck
npm run test
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (88 tests). Post creation runs against a real `mongod` with a fake storage service; the asset lookup runs the real Cloudinary SDK against a local HTTP stand-in. A lookup against a live Cloudinary account is not verified.

**Commit**

```text
feat(posts): validate media ownership and persist posts
```

---

## T09 - Direct Upload and Optimistic UI

**Objective**

Integrate the evidence upload form with direct media transfer, progress feedback, and optimistic post creation.

**Prerequisites**

- T06 completed.
- T07 completed.
- T08 completed.

**Affected files**

- client/src/components/EvidenceUploadForm.tsx
- client/src/components/PostFeed.tsx
- client/src/api/media.ts
- client/src/api/posts.ts
- client/src/hooks/usePosts.ts
- client/src/lib/upload.ts
- client/src/tests/upload.test.ts
- TASK_DECOMPOSITION.md

**Implementation**

- Validate selected files and captions.
- Request signed upload parameters.
- Upload media directly to the configured provider.
- Use native FormData and XMLHttpRequest for Cloudinary.
- Display actual upload progress.
- Submit post metadata after successful upload.
- Implement optimistic pending posts.
- Reconcile pending posts with canonical server responses.
- Roll back or mark failed posts when persistence fails.

**Acceptance criteria**

- Invalid files are rejected before upload.
- Upload progress reflects actual transferred data.
- Binary files do not pass through the backend.
- Successfully uploaded media can become a saved post.
- Pending posts are reconciled with saved posts.
- Upload and persistence failures are handled correctly.
- The upload form is keyboard accessible.

**Verification commands**

```powershell
npm run typecheck
npm run test
npm run dev
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (97 tests). Progress, rollback, retry and double-submit behaviour are tested with a hand-driven XMLHttpRequest and a mocked API. A live upload to Cloudinary is not verified because no account was available.

**Commit**

```text
feat(upload): integrate direct upload and optimistic post creation
```

---

## T10 - Pusher Realtime Synchronization

**Objective**

Synchronize newly created posts across connected clients without repeatedly fetching the entire feed.

**Prerequisites**

- T09 completed.
- Pusher configuration available for live verification.

**Affected files**

- server/src/config/pusher.ts
- server/src/services/realtime.ts
- server/src/controllers/posts.ts
- client/src/lib/pusher.ts
- client/src/hooks/usePosts.ts
- client/src/lib/mergePosts.ts
- client/src/tests/realtime.test.ts
- client/.env.example
- server/.env.example
- TASK_DECOMPOSITION.md

**Implementation**

- Publish canonical posts after successful persistence.
- Use the posts channel and inserted event.
- Subscribe to realtime events on the frontend.
- Validate incoming events with Zod.
- Merge posts using functional state updates.
- Deduplicate posts by _id.
- Handle initial-fetch and optimistic-response races.
- Clean up subscriptions and event listeners.
- Handle publication failures without losing saved posts.

**Acceptance criteria**

- A saved post appears on connected clients.
- Realtime events do not trigger full feed refetches.
- Duplicate events do not create duplicate posts.
- Invalid realtime payloads are rejected.
- Initial-fetch races do not discard newer posts.
- React StrictMode does not create duplicate subscriptions.
- Realtime resources are cleaned up on unmount.

**Verification commands**

```powershell
npm run typecheck
npm run test
npm run dev
```

**Status:** Completed

**Verification notes:** `npm run typecheck`, `npm run lint` and `npm run test` passed (112 tests). The real `pusher-js` client was checked in Chrome against a mocked WebSocket: one connection in StrictMode, the event appears in the feed and causes no refetch. Delivery through a live Pusher app is not verified because no Pusher credentials were available.

**Commit**

```text
feat(realtime): synchronize posts with deduplicated Pusher events
```

---

## T11 - Automated Testing and CI

**Objective**

Verify application functionality, security boundaries, accessibility, and production readiness through automated checks.

**Prerequisites**

- T01 through T10 completed.

**Affected files**

- client/src/tests/
- server/src/tests/
- packages/contracts/
- e2e/
- playwright.config.ts
- .github/workflows/ci.yml
- package.json
- package-lock.json
- TASK_DECOMPOSITION.md

**Implementation**

- Complete Vitest unit and integration tests.
- Verify schema validation.
- Verify authentication rejection.
- Verify HTTP 400 responses.
- Verify successful post creation.
- Verify upload failure and optimistic rollback.
- Verify realtime deduplication, races, and cleanup.
- Add Playwright tests for critical user flows.
- Check keyboard navigation and browser console errors.
- Configure scoped continuous integration checks.

**Acceptance criteria**

- TypeScript checking passes.
- ESLint passes.
- Vitest tests pass.
- Playwright tests pass in the configured test environment.
- The production build succeeds.
- CI does not require committed service credentials.
- Mock-based tests are distinguished from live-service tests.

**Verification commands**

```powershell
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run build
```

**Status:** Completed

**Verification notes:** After a clean `npm ci`: `npm run typecheck`, `npm run lint`, `npm run test` (117 tests), `npm run test:e2e` (7 tests) and `npm run build` passed on Windows. The workflow lives in the repository root as `.github/workflows/lab6-hw1-ci.yml`, the only place GitHub reads, and has not run yet because nothing was pushed. The MongoDB driver is overridden to 6.22.0 for a security fix.

**Commit**

```text
test(app): verify critical flows and configure CI checks
```

---

## T12 - Final Documentation and Verification

**Objective**

Finalize project documentation and verify that all HW1 requirements are implemented and reproducible.

**Prerequisites**

- T01 through T11 completed.

**Affected files**

- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md (student-authored entries only)
- client/.env.example
- server/.env.example

**Implementation**

- Document project overview and architecture.
- Document prerequisite software.
- Document local installation and startup commands.
- Explain Firebase and Firebase Admin configuration.
- Explain MongoDB, media storage, and Pusher configuration.
- Document API endpoints and authentication requirements.
- Explain the direct upload architecture.
- Explain optimistic updates and realtime synchronization.
- Document testing commands and actual verification results.
- Review the repository for exposed credentials.
- Complete the task progress tracker.

**Acceptance criteria**

- A new developer can follow the README.
- Required environment variables are documented.
- No real credentials are committed.
- All twelve tasks are marked completed after verification.
- Actual test results and known limitations are documented.
- The audit contains only genuine student-recorded incidents.
- All HW1 requirements are reviewed.
- No HW2 or HW3 functionality is introduced.

**Verification commands**

```powershell
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run build

git diff --check
git status -sb
git log -12 --oneline
```

**Status:** Completed

**Verification notes:** Final run of `npm run typecheck`, `npm run lint`, `npm run test` (117 tests), `npm run test:e2e` (7 tests) and `npm run build` passed. No local configuration value appears in the task commits. Not verified live: an accepted Firebase sign-in, a Cloudinary upload and a Pusher delivery; the README lists what is needed. The CI workflow has not run on GitHub.

**Commit**

```text
docs(readme): document setup architecture and verification
```

---

## Definition of Done

A task is considered completed only when:

- Its acceptance criteria are satisfied.
- Relevant verification commands have been executed.
- Actual failures and limitations are documented.
- No unrelated changes or sensitive files are staged.
- The task status has been updated to Completed.
- The corresponding Git commit has been created.

## Final Deliverables

- React 19 frontend
- Express 5 backend
- MongoDB database integration
- Firebase authentication
- Signed direct media uploads
- Optimistic post creation
- Pusher realtime synchronization
- Automated tests and CI configuration
- Project_rules.md
- TASK_DECOMPOSITION.md
- AGENTS.md
- AI_FAILURE_AUDIT.md
- README.md
- Twelve planned implementation commits
