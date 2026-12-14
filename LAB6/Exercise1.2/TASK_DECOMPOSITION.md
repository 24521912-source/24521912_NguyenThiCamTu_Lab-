# Task Decomposition — Lab 6, Exercise 1.2

## 1. Project Overview

- **Course:** UIT Web Application Development
- **Lab:** Lab 6
- **Exercise:** 1.2 — Express 5 Signing API & Multer Security
- **Starting point:** Completed Exercise 1.1
- **Working environment:** Windows, VS Code, PowerShell, npm and Git
- **Development approach:** Incremental implementation with one commit per completed task.

## 2. Implementation Strategy

This exercise builds on the implementation completed in Exercise 1.1. Instead of rebuilding the application from scratch, I will reuse the existing client, server, authentication flow and storage architecture wherever they remain suitable.

The original Exercise 1.1 directory must remain unchanged. Only necessary source files, dependency manifests, lockfiles, tests and safe configuration templates will be copied into Exercise 1.2.

The main purpose of this exercise is to improve backend security, modernize database operations where necessary and verify that the media upload process follows the lecture requirements.

Existing features that already satisfy a requirement will be retained and verified rather than unnecessarily rewritten.

The affected paths below describe the expected project structure. They may be adjusted during T01 to match the actual inherited implementation.

## 3. Main Objectives

- Use Express 5 with asynchronous route handlers and centralized error handling.
- Use Mongoose 8 with promise-based database operations.
- Define a strict Post schema with appropriate timestamps and indexes.
- Generate secure, short-lived presigned upload URLs.
- Cryptographically bind the expected Content-Type to the upload signature.
- Use a verified, patched version of Multer.
- Limit avatar uploads to 5 MiB.
- Validate uploaded avatar content using binary signatures.
- Preserve direct-to-storage uploads for normal post media.
- Keep privileged credentials and storage signing operations on the server.
- Verify the implementation through meaningful automated tests.

## 4. Task Progress

| ID | Task | Status |
|---|---|---|
| T01 | Project Inheritance and Setup | Done |
| T02 | Express 5 and Authentication Hardening | Done |
| T03 | Mongoose 8 and Post Schema | Done (Mongoose 9.13.4, see results) |
| T04 | Secure Presigned Upload API | Done |
| T05 | Secure Post Metadata Persistence | Done |
| T06 | Multer Security and Avatar Validation | Done |
| T07 | Integration and Security Testing | Done |
| T08 | Final Verification and Documentation | Done |
| T09 | Local S3-Compatible Development Storage | Done |

---

## T01 — Project Inheritance and Setup

**Status:** Done

### Objective

Prepare Exercise 1.2 by reusing the completed Exercise 1.1 implementation and establishing a working baseline before introducing security improvements.

### Prerequisites

- Exercise 1.1 has been completed.
- Node.js and npm are installed.
- The existing Git repository is available.

### Expected Affected Paths

- `client/`
- `server/`
- `compose.yaml`, if applicable
- `.gitignore`
- `Project_rules.md`
- `TASK_DECOMPOSITION.md`
- `AI_FAILURE_AUDIT.md`

### Implementation

- Inspect the completed Exercise 1.1 project structure.
- Identify the existing authentication and storage providers.
- Copy the necessary application source files and configuration templates.
- Preserve package manifests and lockfiles.
- Exclude node_modules, generated output, previous exercise documentation and private credentials.
- Install dependencies using the inherited lockfiles.
- Check the existing Express, Mongoose, Firebase and storage SDK versions.
- Verify the availability of a maintained, patched Multer release that satisfies the lecture requirement.
- Preserve existing application behavior.
- Initialize the exercise documentation.
- Establish the available build and test commands.

### Acceptance Criteria

- Exercise 1.2 has an independent working project structure.
- Exercise 1.1 remains unchanged.
- Dependencies install successfully.
- Client and server can be built using the inherited configuration.
- Existing tests are executed and their actual results are recorded.
- No private credentials or generated dependencies are committed.
- Any unavailable external service is recorded as a blocker rather than reported as working.

### Verification

- Inspect the package manifests and installed dependency versions.
- Run npm ci in each inherited application that has a lockfile.
- Run the configured typecheck, test and build scripts.
- Verify the existing health endpoint when local configuration permits.
- Inspect Git changes before committing.

### Actual Results

- Copied only Git-tracked Exercise 1.1 `client/`, `server/`, `compose.yaml` and `.gitignore`; Exercise 1.1 is unchanged.
- Inherited versions: Express 5.3.0, Mongoose 9.13.4 (to be aligned with Mongoose 8 in T03), Zod 4.6.7, AWS SDK v3 R2 signer.
- Verified Multer releases: latest is 2.5.0; GHSA-qvfw-j98x-7q72 is fixed in 2.3.0 and GHSA-q7qp-rjg7-q26m in 2.5.0.
- `npm ci` succeeded in `server/` and `client/` (0 vulnerabilities).
- Server: typecheck, lint, build passed; 50/50 Vitest tests passed. Client: lint, build passed; 33/33 Vitest tests passed.
- Blockers: no local MongoDB or Docker service, so the live health endpoint was not started; R2 credentials are not configured locally, so live storage cannot be verified.

### Commit

`chore(lab6-ex12): inherit exercise 1.1 and establish project baseline`

---

## T02 — Express 5 and Authentication Hardening

**Status:** Done

### Objective

Ensure the inherited Express application uses modern asynchronous handlers, consistent request validation and secure Firebase authentication.

### Prerequisites

- T01 completed.

### Expected Affected Paths

- `server/src/`
- `server/src/auth/`
- `server/src/middleware/`
- `server/tests/`
- `server/package.json`
- `server/package-lock.json`

### Implementation

- Verify or upgrade the server to Express 5.
- Preserve asynchronous route handlers where they already satisfy the requirements.
- Remove unnecessary repetitive try/catch blocks.
- Implement centralized four-argument error middleware.
- Configure a reasonable JSON request body limit.
- Use Zod for request validation.
- Verify Firebase Bearer ID tokens through the server-side authentication service.
- Derive authenticated user identity from the verified token.
- Return consistent JSON responses for authentication and validation errors.
- Prevent internal error details from being exposed to clients.
- Add or update HTTP tests using Supertest and deterministic authentication adapters.

### Acceptance Criteria

- Rejected promises from asynchronous handlers reach the centralized error middleware.
- Missing or invalid authentication credentials return HTTP 401.
- Invalid request bodies are rejected before business logic executes.
- Unexpected errors do not expose stack traces or credentials.
- Existing authentication behavior remains functional.
- Relevant automated tests pass.

### Verification

From the server directory:

- `npm ls express`
- `npm run typecheck`
- `npm test`
- `npm run build`

### Actual Results

- Express 5.3.0 confirmed with `npm ls express`; JSON body limit stays at 16 KB.
- Added `server/src/middleware/errors.ts`: `HttpError`, Zod `parseBody` helper and the four-argument `errorHandler` (HttpError, 400 malformed JSON, 413 oversized body, `headersSent` delegation, generic 500 without details).
- `requireAuth` and the media/posts routes now throw; the repeated inline error responses and the try/catch around `Post.create` were removed.
- Typecheck, lint and build passed; 55/55 server tests passed (mocked Firebase verifier and storage, real in-memory `mongod`).

### Commit

`feat(lab6-ex12): harden express error handling and authentication`

---

## T03 — Mongoose 8 and Post Schema

**Status:** Done — kept Mongoose 9.13.4 instead of 8.x for a security reason documented below

### Objective

Modernize the MongoDB integration and establish a strict, properly indexed Post model.

### Prerequisites

- T02 completed.

### Expected Affected Paths

- `server/src/config/`
- `server/src/posts/`
- `server/tests/`
- `server/package.json`
- `server/package-lock.json`

### Implementation

- Verify or upgrade the project to Mongoose 8.
- Use promise-based database connections and operations.
- Remove obsolete Mongoose callbacks and connection options if present.
- Ensure database initialization occurs before accepting application traffic.
- Implement or update the Post model.
- Define required authorUid and mediaUrl fields.
- Define the caption field with appropriate validation.
- Enable automatic createdAt and updatedAt timestamps.
- Enforce strict schema handling.
- Add a descending createdAt index for global feed queries.
- Add an authorUid and createdAt compound index if author-specific feed queries are supported.
- Ensure MongoDB stores metadata rather than media binary content.
- Support clean database disconnection.

### Acceptance Criteria

- Mongoose 8 is installed.
- No obsolete connection flags or error-first database callbacks remain.
- The Post schema enforces its field constraints.
- Unknown fields are handled according to the documented strict schema policy.
- Automatic timestamps are enabled.
- Indexes match the implemented query patterns.
- Schema and database tests pass where the required services are available.

### Verification

From the server directory:

- `npm ls mongoose`
- `npm run typecheck`
- `npm test`
- `npm run build`

Run database integration tests against a dedicated local or approved test database. Inspect the actual indexes when a database connection is available.

### Actual Results

- `npm install mongoose@^8.24.13` (latest `8x` tag) resolved `mongodb@6.20.0`, and `npm audit` reported critical advisories GHSA-qmhq-mh7j-xr7c (fixed only in `mongodb` 7.8.0) and GHSA-c5cf-gf4q-92vj (fixed only in 7.9.0). Mongoose 8 cannot use driver 7, so the downgrade was reverted before committing.
- Kept Mongoose 9.13.4 (`mongodb` 7.9.1, `npm audit`: 0 vulnerabilities). It is promise-only like Mongoose 8, with no callback overloads and no legacy connection flags, which is what the lecture requirement targets.
- `src/index.ts` awaits `mongoose.connect(uri)` before `listen` and closes the HTTP server, then `mongoose.disconnect()`, on SIGINT/SIGTERM.
- Post schema: required `authorUid`, `username`, `caption`, `mediaUrl`; length limits; `timestamps: true`; `strict: 'throw'` (unknown fields raise `StrictModeError`).
- Indexes: `{ createdAt: -1 }` for the global feed, `{ authorUid: 1, createdAt: -1 }` for the new `GET /api/v2/posts?authorUid=` feed, and unique `mediaUrl` to stop one upload backing two posts.
- `tests/postModel.test.ts` checks validation, timestamps, the exact index list and `explain()` winning indexes on a real in-memory `mongod`.
- Typecheck, lint and build passed; 69/69 server tests passed. A live MongoDB instance was not available (no local service or Docker).

### Commit

`feat(lab6-ex12): modernize mongoose connection and post schema`

---

## T04 — Secure Presigned Upload API

**Status:** Done

### Objective

Harden the existing media signing endpoint so that uploads use authenticated, short-lived and Content-Type-bound signatures.

### Prerequisites

- T03 completed.

### Expected Affected Paths

- `server/src/media/`
- `server/src/config/`
- `server/src/auth/`
- `server/tests/`
- `server/.env.example`

### Implementation

- Reuse the existing storage provider when it supports the required signing behavior.
- Use the appropriate S3-compatible signing APIs for presigned PUT uploads.
- Protect the signing endpoint with Firebase authentication.
- Validate the requested MIME type and declared file size using Zod.
- Allow JPEG, PNG and WebP images.
- Apply a maximum declared file size of 5 MiB.
- Generate unique storage object keys associated with the authenticated user.
- Cryptographically bind the expected Content-Type using supported signing options.
- Use a default signature expiry of 120 seconds.
- Enforce a positive expiry that never exceeds 300 seconds.
- Return only the information required by the client.
- Keep storage credentials on the server.
- Avoid logging signed upload URLs.
- Preserve the direct browser-to-storage upload architecture.

### Acceptance Criteria

- Unauthenticated users cannot request signed upload URLs.
- Unsupported MIME types and invalid declared sizes are rejected.
- Object keys are unique and associated with the authenticated owner.
- The generated signature explicitly covers the expected Content-Type.
- The signature expiry does not exceed 300 seconds.
- Normal post media is uploaded directly to storage instead of passing through Express.
- No privileged storage credentials are exposed to the client.

### Verification

From the server directory:

- `npm run typecheck`
- `npm test`
- `npm run build`

Inspect generated signatures without exposing complete signed URLs. Where approved storage credentials are available, verify that a matching Content-Type is accepted and a changed Content-Type is rejected.

Mocked signing tests must not be reported as proof of live storage enforcement.

### Actual Results

- Kept the Exercise 1.1 Cloudflare R2 provider (`S3Client`, `PutObjectCommand`, `getSignedUrl`) with `signableHeaders: content-type, content-length`.
- Added `UPLOAD_URL_TTL_SECONDS` (default 120, Zod-validated 1–300) and a second guard in `createR2Storage` that throws `RangeError` outside 1–300 seconds.
- `POST /api/v2/media/sign` still requires a verified Firebase token, validates `{ mimeType, size }` (JPEG/PNG/WebP, 1 B–5 MiB) before signing, builds `media/<uid>/<uuid>.<ext>` keys and returns only `uploadUrl` and `publicUrl`. No signed URL is logged.
- Local signature tests with a frozen clock show that changing only the Content-Type, or only the declared size, changes `X-Amz-Signature`, and that `X-Amz-SignedHeaders` lists `content-type`, `content-length` and `host`.
- Typecheck and lint passed; 83/83 server tests passed.
- Not verified live: no R2 credentials are configured locally, so a real R2 rejection of a changed Content-Type was not observed. The signing tests are local HMAC computations, not proof of live storage enforcement.

### Commit

`feat(lab6-ex12): secure presigned uploads with content type binding`

---

## T05 — Secure Post Metadata Persistence

**Status:** Done

### Objective

Ensure post creation only accepts valid media metadata associated with the authenticated user.

### Prerequisites

- T04 completed.

### Expected Affected Paths

- `server/src/posts/`
- `server/src/media/`
- `server/src/auth/`
- `server/tests/`
- Relevant client media upload services, if necessary.

### Implementation

- Protect the post creation endpoint with Firebase authentication.
- Validate incoming metadata using Zod.
- Derive authorUid from the verified Firebase identity.
- Associate uploaded objects with their authenticated owner.
- Reject unauthorized object references and arbitrary media URLs.
- Verify object existence, size and supported metadata using the storage provider.
- Derive the durable media reference from trusted server-side information.
- Persist metadata only after the required upload verification succeeds.
- Prevent temporary presigned upload URLs from being stored as permanent media references.
- Preserve the existing client upload workflow.

### Acceptance Criteria

- Post creation requires authentication.
- Clients cannot impersonate another author.
- Users cannot reference another user's uploaded objects.
- Missing, oversized or invalid storage objects are rejected.
- Failed uploads do not create successful posts.
- MongoDB stores only the required post metadata.
- Temporary signing URLs are not persisted as durable media references.

### Verification

From the server directory:

- `npm run typecheck`
- `npm test`
- `npm run build`

Verify successful post creation and rejection of unauthorized, missing or invalid media objects.

Document the limitations of storage metadata verification. It must not be described as full binary content validation.

### Actual Results

- Inherited behavior retained: `POST /api/v2/posts` requires a verified token, uses a strict Zod body (`caption`, `mediaUrl` only), takes `authorUid`/`username` from the token and accepts only exact `CDN_BASE_URL/media/<own uid>/<uuid>.<ext>` URLs.
- New `verifyStoredUpload` rejects missing, empty, unknown-size and oversized objects, missing or non-allowlisted Content-Types, and Content-Types that differ from the key extension. Upstream HEAD failures return 502 without details and create no post.
- The persisted `mediaUrl` is rebuilt from the verified key; presigned URLs (other host, query string) are rejected.
- Limitation: HEAD metadata only reports the stored Content-Type label and size. It does not prove that the bytes are a valid or safe image.
- Typecheck and lint passed; 90/90 server tests passed (storage mocked, MongoDB real in-memory).

### Commit

`feat(lab6-ex12): enforce secure post metadata persistence`

---

## T06 — Multer Security and Avatar Validation

**Status:** Done

### Objective

Implement a separate, bounded avatar upload endpoint using a patched Multer release and binary content validation.

### Prerequisites

- T05 completed.

### Expected Affected Paths

- `server/src/middleware/`
- `server/src/media/`
- `server/src/routes/`, if applicable
- `server/tests/`
- `server/package.json`
- `server/package-lock.json`

### Implementation

- Verify the available Multer releases and relevant security advisories.
- Install a maintained, patched version meeting the minimum lecture requirement.
- Configure Multer memoryStorage.
- Apply Multer only to the dedicated avatar upload route.
- Authenticate the user before processing the multipart request.
- Accept one avatar file per request.
- Limit the file size to 5 × 1024 × 1024 bytes.
- Configure bounded multipart fields, parts and other supported limits.
- Apply reasonable request and concurrency limits.
- Reject missing, empty and unexpected files.
- Validate the declared MIME type.
- Inspect the actual file buffer using binary signatures.
- Reject unsupported formats, MIME mismatches and malformed or truncated content detectable by the implemented validation.
- Use generated storage object names instead of user-provided filenames.
- Handle Multer errors through the centralized error middleware.
- Prevent invalid uploads from reaching the storage adapter.
- Store validated avatars through the appropriate storage adapter when available.

### Acceptance Criteria

- The installed Multer release satisfies the verified security requirement.
- Authentication occurs before multipart parsing.
- Multer is not registered globally.
- Valid small JPEG, PNG and WebP files are accepted.
- Files exceeding 5 MiB are rejected.
- Empty files and unexpected file fields are rejected.
- Forged MIME types and unsupported binary signatures are rejected.
- Malformed multipart requests produce controlled error responses.
- Rejected uploads do not trigger storage writes.
- Normal post-media uploads continue to bypass Multer.

### Verification

From the server directory:

- `npm ls multer`
- `npm audit`
- `npm run typecheck`
- `npm test`
- `npm run build`

Test genuine image fixtures, forged images, empty uploads, malformed multipart requests and exact file-size boundaries.

Review audit findings and document unresolved issues. Do not apply forced dependency upgrades without checking compatibility.

### Actual Results

- Installed `multer@2.5.0` (latest; fixes GHSA-qvfw-j98x-7q72 from 2.3.0 and GHSA-q7qp-rjg7-q26m from 2.5.0) and `@types/multer@2.3.0`. `npm audit`: 0 vulnerabilities.
- New route `POST /api/v2/users/me/avatar` (`server/src/routes/avatar.ts`): `requireAuth` → multipart Content-Type check (415) → per-process concurrency limit of 4 (503) → `multer.memoryStorage().single('avatar')` → handler. Multer is not registered globally.
- Limits: `fileSize` 5 × 1024 × 1024, `files` 1, `fields` 0, `parts` 1, `fieldNameSize` 64, `fieldSize` 1024, `headerPairs` 20. A synchronous `fileFilter` rejects declared types other than JPEG/PNG/WebP (415).
- `server/src/media/imageSignature.ts` checks JPEG (SOI + EOI), PNG (signature, IHDR, IEND) and WebP (RIFF/WEBP, VP8 chunk, RIFF length) and rejects unknown, mismatched or truncated content (415). It does not decode pixels or scan for malware.
- `MulterError` maps to 413 (`LIMIT_FILE_SIZE`) or 400. Other busboy parse errors become 400 `Malformed multipart body`. Keys are `avatars/<uid>/<uuid>.<ext>`; client filenames are ignored. Valid avatars are written through `MediaStorage.putObject`.
- `tests/avatar.test.ts` uses genuine Pillow-encoded fixtures plus forged, truncated, empty, oversized (exactly 5 MiB accepted, 5 MiB + 1 rejected), malformed, multi-file, extra-field, unauthenticated and concurrency cases, and asserts that no storage write happens on failure. Mutation checks were run by temporarily removing the error mapping, the magic-byte checks and the auth-first order; each made tests fail before the code was restored.
- Typecheck, lint and build passed; 122/122 server tests passed. Storage is mocked, so no real R2 avatar write was performed.

### Commit

`feat(lab6-ex12): implement bounded multer avatar uploads`

---

## T07 — Integration and Security Testing

**Status:** Done

### Objective

Verify that the inherited client, Express backend, authentication, storage services and upload security controls work together correctly.

### Prerequisites

- T06 completed.

### Expected Affected Paths

- `client/src/`, if integration changes are required
- `client/tests/`
- `server/tests/`
- Test configuration and fixtures
- Relevant package manifests and lockfiles

### Implementation

- Review existing tests inherited from Exercise 1.1.
- Preserve previously working functionality.
- Update the client integration where backend contracts have changed.
- Verify the direct-to-storage upload workflow.
- Test successful and failed authentication.
- Test Express asynchronous error propagation.
- Test Zod request validation.
- Test secure signing options and signature expiry.
- Test storage object ownership and metadata verification.
- Test Post schema validation, timestamps and indexes.
- Test Multer file-size boundaries.
- Test forged MIME types and invalid binary signatures.
- Test malformed multipart requests.
- Test that invalid uploads do not cause storage writes.
- Test that failed media uploads do not create posts.
- Run applicable browser end-to-end tests.
- Separate deterministic mocked tests from live integration tests.

### Acceptance Criteria

- Existing authentication functionality remains operational.
- Normal post media continues to upload directly to cloud storage.
- Avatar uploads use the dedicated bounded Multer endpoint.
- Security-related failure cases return the expected responses.
- Invalid requests do not trigger unauthorized storage or database operations.
- Applicable unit, integration and end-to-end tests pass.
- External services that cannot be tested are explicitly identified.
- Existing assertions are not weakened to obtain passing results.

### Verification

Run the configured checks from the relevant client and server directories:

- `npm run typecheck`
- `npm run lint`, where configured
- `npm test`
- `npm run build`
- `npm run test:e2e`, where configured

Run approved live Firebase, MongoDB and storage integration checks when the necessary configuration is available.

### Actual Results

- Backend contracts used by the inherited client (`/api/v2/media/sign`, `/api/v2/posts`) are unchanged, so no client source change was needed.
- Client: typecheck and lint passed; 33/33 Vitest tests passed; 7/7 Playwright E2E tests passed (mocked Firebase, API and storage). The upload E2E test now also asserts that the only `/api` calls are two small `application/json` requests, so post media never passes through Express or Multer.
- Server: 122 tests passed and 3 skipped (the opt-in live R2 suite `tests/live/r2.live.test.ts`, which needs `LIVE_R2=1` and real R2 credentials).
- Manual smoke run: the built server (`node dist/index.js`) started against a `mongodb-memory-server` instance with placeholder R2 settings and returned `GET /api/health` 200, `GET /api/v2/posts` 200 `[]`, and 401 for unauthenticated sign and avatar requests. On Windows, `child.kill('SIGINT')` terminates the process directly, so the SIGINT/SIGTERM shutdown handler was not exercised.
- Not verified live: real Firebase ID-token verification, a real R2 upload with Content-Type rejection, and a persistent MongoDB service, because none is configured locally (no R2 credentials, no MongoDB service or Docker).

### Commit

`test(lab6-ex12): verify upload security and integration flows`

---

## T08 — Final Verification and Documentation

**Status:** Done

### Objective

Complete the final technical review, confirm compliance with the lecture requirements and prepare the exercise documentation.

### Prerequisites

- T07 completed.

### Expected Affected Paths

- `README.md`
- `TASK_DECOMPOSITION.md`
- `AI_FAILURE_AUDIT.md`, only when actual entries are needed
- Minor implementation files if final corrections are required

### Implementation

- Review all six lecture requirements.
- Verify the installed dependency versions.
- Confirm that obsolete database APIs have been removed.
- Review the Express error handling implementation.
- Verify the Post schema and indexes.
- Review signing expiry and Content-Type binding.
- Review Multer configuration and binary signature validation.
- Review environment variable handling.
- Check that private credentials are not tracked by Git.
- Run the final configured verification commands.
- Document actual results and remaining limitations.
- Complete the README with installation and usage instructions.
- Review the AI failure audit for accuracy.
- Update the final task statuses.

### Acceptance Criteria

- All six lecture requirements are addressed.
- Applicable automated checks pass.
- Remaining external service blockers are documented.
- No private credentials or generated dependencies are committed.
- The README explains the application architecture and security controls.
- The README clearly distinguishes post-media uploads from avatar uploads.
- The task decomposition reflects the actual implementation status.
- Exercise 1.1 remains unchanged.
- All completed tasks have corresponding Git commits.

### Verification

- Run all applicable client and server lint, typecheck, test, build and end-to-end commands.
- Review `npm audit` findings.
- Run `git diff --check`.
- Review staged changes.
- Inspect the final Git status and commit history.
- Confirm that only Exercise 1.2 files are included in the final exercise commit.

### Actual Results

- Final checks: server lint, typecheck and build passed, 122 tests passed and 3 live tests skipped; client lint, typecheck and build passed, 33 Vitest and 7 Playwright tests passed; `npm audit` reported 0 vulnerabilities in both packages.
- Versions: Express 5.3.0, Mongoose 9.13.4, Multer 2.5.0, Zod 4.6.7.
- `git diff 05327f0 HEAD -- LAB6/Exercise1.1` is empty. Only `.env.example` placeholder files are tracked; no secrets, `node_modules`, `dist` or reports are tracked.
- README documents the architecture, the difference between post-media and avatar uploads, the API, security controls, verification results and limitations.

### Commit

`docs(lab6-ex12): finalize verification and exercise documentation`

---

## T09 — Local S3-Compatible Development Storage

**Status:** Done

### Objective

Let the Exercise 1.2 application run end to end without a Cloudflare account by porting the local RustFS storage setup that was added to Exercise 1.1 after T01.

### Prerequisites

- T08 completed.
- Exercise 1.1 commit `8e0a44c` (local S3-compatible storage) as the source.

### Affected Paths

- `compose.yaml`, `dev/storage-cors.json`, `dev/storage-policy.json`
- `server/src/config/env.ts`, `server/src/storage/r2.ts`, `server/src/index.ts`, `server/.env.example`
- `server/tests/env.test.ts`, `server/tests/r2.test.ts`, `server/tests/live/r2.live.test.ts`
- `client/src/schemas/media.ts`, `client/src/schemas/post.ts`, `client/src/services/mediaUpload.ts`, `client/tests/mediaUpload.test.ts`
- `README.md`

### Acceptance Criteria

- `STORAGE_ENDPOINT` can replace `R2_ACCOUNT_ID`, and one of the two is required.
- `UPLOAD_URL_TTL_SECONDS` and the 300-second cap from T04 are preserved.
- The client accepts plain HTTP storage URLs only on loopback hosts.
- The server starts against local MongoDB and RustFS.
- The live storage suite passes against RustFS.

### Verification

- Server and client lint, typecheck, test, build; client E2E.
- `$env:LIVE_R2='1'; npx vitest run tests/live` against the local RustFS service.

### Actual Results

- Server: lint, typecheck and build passed; 124 passed, 3 skipped. The live suite against local RustFS passed 3/3: a matching PUT was stored, and a changed Content-Type or body length was rejected with 403.
- Client: lint, typecheck and build passed; 35 Vitest and 7 Playwright tests passed.
- The built server started on a spare port against Docker MongoDB and RustFS. `/api/health` and `GET /api/v2/posts` returned 200, and the real Firebase Admin verifier rejected a forged token with 401.
- Not verified: a browser upload with a real Firebase ID token, and Cloudflare R2 itself.

### Commit

`feat(lab6-ex12): add local S3-compatible storage for development`

---

## 5. Git Workflow

Each task must be completed, verified and committed before moving to the next task.

The standard workflow is:

1. Implement the current task.
2. Run the relevant verification commands.
3. Resolve any discovered issues.
4. Record genuine AI-generated failures in the audit when applicable.
5. Update the current task status.
6. Review the changed files.
7. Stage only files related to the current task.
8. Create the corresponding Conventional Commit.
9. Verify the commit and working tree.

Use explicit file paths when staging changes. Do not include unrelated exercises, credentials, environment files, node_modules or generated build output.

Commits remain local unless pushing has been explicitly authorized.

## 6. Definition of Done

Exercise 1.2 is considered complete when:

- [x] Exercise 1.1 has been preserved.
- [x] Express 5 is used correctly.
- [x] Asynchronous errors reach centralized error middleware.
- [x] Mongoose 8 uses modern promise-based operations. (Mongoose 9.13.4 is used instead because Mongoose 8 depends on a MongoDB driver with an unpatched critical advisory; see T03.)
- [x] The Post schema includes the required fields.
- [x] Automatic timestamps and appropriate indexes are configured.
- [x] Firebase authentication protects the relevant endpoints.
- [x] Presigned upload URLs expire within 300 seconds.
- [x] The expected Content-Type is cryptographically bound. (Verified locally through signature tests; live R2 enforcement has not been verified.)
- [x] Post metadata is associated with the authenticated owner.
- [x] Multer uses a verified patched release.
- [x] Avatar upload size is limited to 5 MiB.
- [x] Avatar binary signatures are validated.
- [x] Normal post media is uploaded directly to cloud storage.
- [x] Invalid uploads do not trigger unauthorized persistence.
- [x] Applicable automated tests pass.
- [x] Live service limitations are documented.
- [x] No privileged credentials are committed.
- [x] The README is complete.
- [x] Genuine AI failures are documented accurately when applicable.
- [x] Every completed task has a corresponding Git commit.