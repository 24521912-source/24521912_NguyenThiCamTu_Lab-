
# Task Decomposition â€” Lab 6, Exercise 1.1

## Project Objective

Replace legacy GridFS media uploads with a secure presigned
storage architecture using React, Express 5, Firebase
Authentication, Cloudflare R2, and MongoDB.

Media files must be uploaded directly from the browser to
object storage without passing through the application server.

## Task Overview

| ID | Task | Status |
|---|---|---|
| T01 | Project governance and planning | Completed |
| T02 | Client and server initialization | Pending |
| T03 | Environment configuration and validation | Pending |
| T04 | Firebase authentication and authorization | Pending |
| T05 | Cloudflare R2 presigned upload endpoint | Pending |
| T06 | Direct browser upload service | Pending |
| T07 | Accessible media upload interface | Pending |
| T08 | MongoDB post metadata persistence | Pending |
| T09 | Integration and automated testing | Pending |
| T10 | Final verification and documentation | Pending |

---

## T01 â€” Project Governance and Planning

Objective:
Establish the project rules, task boundaries, and audit workflow.

Prerequisites:
- Existing Git repository.
- Node.js and npm installed.

Affected files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Acceptance criteria:
- Project rules are preserved.
- Tasks have clear responsibilities.
- The audit file is initialized without fabricated incidents.

Verification:
- git status --short -- .
- git diff --check

Commit:
docs(lab6-ex11): establish project governance and task plan

---

## T02 â€” Client and Server Initialization

Objective:
Initialize a React 19 TypeScript client and an Express 5 server.

Prerequisites:
- T01 completed.

Affected paths:
- client/
- server/
- .gitignore

Acceptance criteria:
- Both applications start successfully.
- Express exposes a health endpoint.
- TypeScript strict mode is enabled.
- Previous exercises remain unchanged.
- No legacy GridFS dependencies are introduced.

Verification:
- Client typecheck, lint, and build.
- Server typecheck and build.
- HTTP health endpoint check.

Commit:
chore(lab6-ex11): initialize client and server applications

---

## T03 â€” Environment Configuration and Validation

Objective:
Configure and validate application environment variables.

Prerequisites:
- T02 completed.

Affected paths:
- client/.env.example
- server/.env.example
- client/src/config/
- server/src/config/
- .gitignore

Acceptance criteria:
- Required environment variables are validated.
- Public and private configuration are separated.
- Storage credentials remain server-side.
- Local secrets are excluded from Git.

Verification:
- Environment validation tests.
- Client and server typecheck.
- Git ignore checks.

Commit:
feat(lab6-ex11): add secure environment configuration

---

## T04 â€” Firebase Authentication and Authorization

Objective:
Protect media signing and post creation endpoints.

Prerequisites:
- T03 completed.

Affected paths:
- client/src/auth/
- server/src/middleware/
- server/src/config/
- Related tests.

Acceptance criteria:
- Firebase Authentication uses the modular client SDK.
- Firebase Admin verifies bearer ID tokens.
- Missing or invalid tokens are rejected.
- Authenticated user identity is derived from verified tokens.

Verification:
- Authentication middleware tests.
- Client authentication tests.
- Typecheck and lint.

Commit:
feat(lab6-ex11): implement Firebase authentication

---

## T05 â€” Cloudflare R2 Presigned Upload Endpoint

Objective:
Generate short-lived upload authorization for authenticated users.

Prerequisites:
- T04 completed.

Affected paths:
- server/src/storage/
- server/src/routes/
- server/src/schemas/
- Related tests.

Acceptance criteria:
- POST /api/v2/media/sign is protected.
- The endpoint validates mimeType and size.
- JPEG, PNG, and WebP are supported.
- The maximum declared file size is 5 MiB.
- Object keys are generated securely.
- Presigned PUT URLs expire after 120 seconds.
- Responses contain uploadUrl and publicUrl.
- Media binary data never passes through Express.

Verification:
- Signing endpoint tests.
- Invalid MIME type and size tests.
- Unauthorized request tests.
- Server typecheck.

Commit:
feat(lab6-ex11): implement presigned R2 upload endpoint

---

## T06 â€” Direct Browser Upload Service

Objective:
Upload media directly from the browser to object storage.

Prerequisites:
- T05 completed.

Affected paths:
- client/src/services/
- client/src/schemas/
- Related tests.

Acceptance criteria:
- The signing request includes a Firebase ID token.
- The signing response is validated.
- The raw File is uploaded using HTTP PUT.
- Content-Type matches the signed request.
- Failed uploads do not create successful post records.
- No storage secret is exposed to the browser.

Verification:
- Upload service unit tests.
- Signing failure tests.
- Storage upload failure tests.

Commit:
feat(lab6-ex11): implement direct browser media uploads

---

## T07 â€” Accessible Media Upload Interface

Objective:
Build a usable interface for selecting and uploading images.

Prerequisites:
- T06 completed.

Affected paths:
- client/src/components/
- client/src/App.tsx
- client/src/index.css
- Related tests.

Acceptance criteria:
- File selection and caption inputs have accessible labels.
- Invalid files are rejected before upload.
- Pending, success, and error states are displayed.
- Duplicate submissions are prevented.
- Keyboard interaction is supported.

Verification:
- Component tests.
- Accessibility interaction tests.
- Browser verification.

Commit:
feat(lab6-ex11): build accessible media upload interface

---

## T08 â€” MongoDB Post Metadata Persistence

Objective:
Persist post metadata after successful media upload.

Prerequisites:
- T07 completed.

Affected paths:
- compose.yaml
- server/src/models/
- server/src/routes/
- server/src/services/
- client/src/services/
- Related tests.

Acceptance criteria:
- MongoDB stores media URLs and post metadata only.
- Post creation requires authentication.
- User ownership is derived from verified identity.
- Submitted media references are validated against
  authorized uploads.
- Arbitrary external media URLs are rejected.
- Failed uploads do not create post records.
- No GridFS collections or binary media chunks are used.

Verification:
- MongoDB integration tests.
- Post creation endpoint tests.
- Invalid media reference tests.
- Database inspection.

Commit:
feat(lab6-ex11): persist uploaded media metadata

---

## T09 â€” Integration and Automated Testing

Objective:
Verify the complete authentication, signing, upload,
and metadata persistence workflow.

Prerequisites:
- T08 completed.

Affected paths:
- client/tests/
- server/tests/
- client/playwright.config.ts
- Relevant test configuration.

Acceptance criteria:
- Vitest tests pass.
- Playwright browser tests pass.
- Invalid and unauthorized requests are rejected.
- Upload failures are handled correctly.
- Database records contain metadata rather than media binary.
- Mocked tests are clearly distinguished from live tests.

Verification:
- Client and server tests.
- Playwright end-to-end tests.
- Client and server typecheck, lint, and build.

Commit:
test(lab6-ex11): verify presigned media upload workflow

---

## T10 â€” Final Verification and Documentation

Objective:
Complete the exercise documentation and quality checks.

Prerequisites:
- T09 completed.

Affected paths:
- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, if applicable.

Acceptance criteria:
- Setup and execution instructions are documented.
- API contracts and environment variables are documented.
- Storage architecture is explained.
- Live integration limitations are reported honestly.
- Actual test results are recorded.
- All completed tasks have separate commits.
- No credentials or temporary artifacts are committed.

Verification:
- Full client and server quality checks.
- Live smoke test when credentials are available.
- git diff --check
- git status -sb
- git log --oneline

Commit:
docs(lab6-ex11): finalize verification and documentation

