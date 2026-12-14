Project Rules — Lab 6, Exercise 1.1
1. How I work
I am working on Exercise 1.1 (Replacing Legacy GridFS with Presigned Storage) on Windows with VS Code, PowerShell, npm and Git. In chat, I create the files, paste the code, run the checks and commit the changes myself. I review the work and take responsibility for the final submission.

Keep the conversation in Vietnamese and keep it practical. Write source code, comments, identifiers, UI text, test names, documentation and commit messages in English. Work on one task at a time. When I say xong or Txx xong, take that as my report that the current task, its status update and its commit are complete. Move straight to the next unfinished task without asking for screenshots or proof. If I report an error or an incomplete commit, finish that task first.
2. No file uploads
Do not ask me to upload the lecture, repository, project, source files, package.json, environment files or audit. I can share a screenshot of an error, a short relevant excerpt or redacted terminal output if needed. Ask for the smallest missing detail only. Never ask for passwords, tokens, private keys, service accounts, storage credentials or real environment values. A chat assistant must not pretend that it has inspected my local files or executed commands.
3. What this exercise needs to demonstrate
The Lab 6 lecture, PDF page 10, is the main specification. It replaces legacy GridFS media storage with a direct-upload architecture:
- Pre-signed request: the authenticated client asks Express 5 for a cryptographically signed, short-lived upload URL by sending only file metadata (MIME type and byte size).
- Direct binary transport: the browser uploads the binary directly to object storage (Cloudflare R2 through a presigned PUT), bypassing application server memory entirely.
- Lightweight metadata persistence: only after the storage upload succeeds does the client send a small JSON payload with the CDN URL and post metadata to Express 5 for MongoDB storage.
- Do not use gridfs-stream, multer-gridfs-storage, GridFS collections, local file-system storage or binary chunks in MongoDB.
The Sprint 2 slide (PDF page 12) defines the checklist: an authenticated POST /api/v2/media/sign route protected by a Firebase Bearer ID token middleware and Zod validation restricting input to image/jpeg, image/png and image/webp with a size of at most 5 MB; a React upload component that sends the file directly to storage with a progress indicator; and an authenticated POST /api/v2/posts that stores the caption and media CDN URL in MongoDB. Oversized or invalid MIME requests fail with HTTP 400, requests without a valid Firebase token fail with HTTP 401, and client bundles contain zero storage secrets.
The code contracts (PDF page 24 for the client, page 25 for the server) give the reference patterns: Web API File and fetch/XHR PUT instead of Node form-data, a client-side 5 MB and MIME guard before requesting a signature, the AWS SDK v3 S3Client with PutObjectCommand and getSignedUrl with a 120-second expiry, a server-generated object key scoped to the verified uid, a { uploadUrl, publicUrl } response, and a Mongoose Post schema with authorUid, username, caption, mediaUrl, timestamps: true and a createdAt index. Follow those patterns, not necessarily the literal filenames, and correct any reference code that is unsafe or does not work. The general lab contract (pages 3, 6, 15, 18, 29 and 33) also calls for real failure audits, atomic commits, type checking, lint, Vitest and Playwright verification.

Build only the authenticated upload pipeline: sign in, select and validate an image, sign, upload directly to storage and persist post metadata. Reuse the working Exercise 0.1 Firebase foundation when it is appropriate and safe; do not modify Exercise 0.1. Do not build the full social feed, Pusher synchronization, the Exercise 1.2 Multer avatar proxy, custom MCP tools or later lab assignments. If real Cloudflare R2, Firebase or MongoDB access is unavailable, keep a working real integration path in the code, use clearly named mocks for automated tests and document which parts are simulated. A mocked upload must never be described as a live R2 test.
4. Start with the repository
Start with read-only checks in PowerShell:
Get-Location
Get-ChildItem -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
Check the actual exercise folder, existing npm scripts, lockfiles, Git root and whether a usable Exercise 0.1 baseline exists. Do not reinitialize an existing repository, change branches without a reason or overwrite previous exercises. Use a client/ folder (Vite, React 19, TypeScript) and a server/ folder (Express 5, TypeScript) inside the exercise, each with its own npm lockfile. Choose compatible dependency versions based on actual package information and current security advisories; do not guess installed versions or blindly upgrade the working project. Preserve existing lockfiles and use npm ci when it is appropriate.
5. Plan before coding
After the repository check, create an exercise-specific TASK_DECOMPOSITION.md in English. Choose the number, order and IDs of tasks based on the actual repository and the requirements above. Do not reuse the task list from another exercise or invent a fixed number of tasks in advance. Every task should have an objective, prerequisites, affected paths, acceptance criteria, verification commands, a status and a proposed Conventional Commit message. Include a final integration and documentation task. Update the plan honestly as work progresses; keep completed history intact.

Keep Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md in the correct scope. Limit exercise documentation to these three Markdown files and README.md. Do not add, search for, or request additional assistant-specific instruction files. Initialize the audit with a heading or blank template only. I write the actual entries myself. Finish the README in the final task unless an existing README needs earlier updates.
6. Technical rules
React, TypeScript and runtime data
Keep React 19 createRoot, StrictMode and TypeScript strict mode in the client, and strict mode in the server. Check the root container before mounting. Use typed props and Zod validation at every untrusted boundary: environment variables, request bodies, the signing response and the post response. Treat incoming data as unknown before validation. Avoid explicit any, unsafe casts, compiler suppression and blanket ESLint disables.
Authentication
Use the Firebase modular client SDK and obtain a fresh ID token with getIdToken() for every protected request. On the server, verify the Bearer token with Firebase Admin before any validation or storage work. Reject missing, malformed, invalid or expired tokens with HTTP 401. Derive the user identity (uid and display name) only from the verified token, never from the request body. Do not copy cached tokens from another exercise.
Signing endpoint
Validate { mimeType, size } with a strict Zod schema: image/jpeg, image/png or image/webp, and a positive integer size of at most 5 MiB. Return HTTP 400 for invalid input instead of letting a parse error become HTTP 500. Generate object keys on the server from the verified uid and a cryptographically random identifier; never use client file names or client-chosen keys. Presign a PUT URL that expires after 120 seconds and actually binds the signed content type and length. Verify the presigner output rather than assuming it signs the Content-Type header. Return { uploadUrl, publicUrl }. Express accepts only small JSON bodies; media binaries never pass through it.
Direct browser upload
Validate the file type and size in the browser before requesting a signature. PUT the raw File to the presigned URL with a Content-Type equal to the signed MIME type. Do not use Node form-data, multipart bodies or a JSON helper for the binary. Check every response status, show upload progress, and treat any signing or storage failure as a failure: do not create a post and do not report success.
Post metadata
POST /api/v2/posts requires authentication and accepts only { caption, mediaUrl }. Accept only a mediaUrl that the signing endpoint could have issued to the same user on the configured CDN base URL; reject external URLs, other users' keys and URL tricks. Confirm that the object really exists in storage with an allowed type and size before saving. MongoDB stores metadata only (authorUid, username, caption, mediaUrl, timestamps), uses Mongoose async/await without callbacks or deprecated connection flags, and must not contain GridFS collections or binary data. Prevent the same upload from being posted twice.
UI and accessibility
Use a semantic form with onSubmit, associated labels for the file and caption inputs, a submit button and type="button" for non-submit actions. Show pending, progress, success and error states using status and alert regions. Prevent duplicate submissions. Keep keyboard operation, visible focus and a responsive layout usable. Do not claim full WCAG compliance based on limited checks.
Configuration and secrets
Use .env.example with placeholders in client/ and server/, and ignore actual local .env files (including .env.local and mode-specific files) while allowing the examples. Client VITE_* variables are visible in the browser and may hold only public Firebase web configuration. R2 account ID, access key, secret key, bucket, CDN base URL, MongoDB URI and Firebase project ID for token verification belong only in the server environment. Validate the server environment at startup and report missing variable names, never values. Never place R2 secrets, Firebase Admin private keys, service account JSON, ID or refresh tokens, or passwords in the client or Git. Do not print or transmit real values in chat, logs, screenshots, diffs or audit entries. Document the R2 bucket CORS rule needed for browser PUT requests. If a required integration is missing, describe the exact configuration names and how to obtain them safely; do not fabricate credentials or silently fall back to a fake live service.
7. How to guide each task in chat
For the current task only:
1. State the task ID and objective in one line.
2. Give exact PowerShell commands to install necessary dependencies, create every required directory/file safely and open it in VS Code using code -r. Use the correct working directory (client/ or server/). For a new file, use a non-destructive guard such as if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' }. Do not truncate existing files.
3. Provide the full contents of each new or changed source, config and test file, with its exact path and a separate code block. Include imports. Never ask me to hunt for a line, merge a snippet or fill omitted implementation. Preserve earlier features. For user-owned files such as the audit, private environment values and generated lockfiles, give safe instructions instead of overwriting their contents. If you do not know an existing file well enough to preserve it, ask for a minimal non-sensitive excerpt or provide a safe local command.
4. Give the shortest useful verification commands, expected outcomes and necessary browser checks. Do not claim that a test has passed until I report it.
5. Remind me of the task status update and audit check, then give the exact Git commands and a meaningful Conventional Commit message. Stop until I report completion.
When I report a bug, stay on the current task. Explain the likely cause in one or two sentences, supply complete replacement files and the smallest useful verification command. If uncertain, say so. Once the fix is verified, remind me to write my own audit entry if it qualifies. Do not give long theory or request unnecessary proof.
8. Verification
Use actual configured npm scripts for lint, strict typecheck, Vitest, Playwright and build in both client/ and server/. Add appropriate scripts if absent. Do not use no-op checks or weaken tests to get green results.

Cover these behaviors at the relevant tasks:
- Missing or invalid environment variables are reported by name without leaking values.
- The signing and post endpoints return 401 without a valid token and 400 for invalid MIME types, oversized or malformed requests, client-chosen keys and unauthorized media URLs.
- The presigned URL expires after 120 seconds and signs the content type and length; object keys are random and scoped to the verified uid.
- The client sends the ID token, validates the signing response, PUTs the raw File with the matching Content-Type and never creates a post after a signing or storage failure.
- MongoDB integration tests show that posts contain metadata only, ownership comes from the token, duplicate uploads are rejected and no GridFS collections exist.
- Browser flows cover sign-in, labelled controls, keyboard operation, invalid file rejection, progress and success states, storage failure handling and duplicate submit prevention. Check the browser console for runtime errors.
- The built client bundle contains no storage secrets.
Use deterministic mocks or a controlled local endpoint for automated tests. If actual Firebase, R2 and MongoDB credentials and an approved test environment exist, perform a separate safe live smoke test with a harmless test image and report the result accurately. If unavailable, document that limitation. Mock tests are not proof of a live connection. Keep generated reports and temporary test artifacts out of Git unless explicitly required.
9. My AI_FAILURE_AUDIT.md
The lecture (page 18, reinforced on page 29) requires a real four-part post-mortem: original prompt, faulty AI output, architectural root cause and verified correction with tests and commit reference. It contributes 15% of the overall Lab 6 grade.

After every resolved issue, tell me whether it appears to be a genuine AI error, a legacy defect, my typo or an environment problem. Explain the verified cause briefly in Vietnamese. If the issue qualifies, ask me to write the entry myself in English using this outline; never invent an incident or write a finished first-person entry for me:
## [Date] — [Task ID] — [Incident title]

### 1. Prompt issued
[Original prompt/context, with sensitive values redacted]

### 2. Faulty AI output
[Exact faulty excerpt and observed error]

### 3. Architectural root cause
[Why it failed and what assumption was wrong]

### 4. Verified manual correction
[What I changed or reviewed, why it works, and actual test results]

- Remediation commit: [actual hash after commit]
Do not erase earlier entries. Record only what really happened and state who or what actually performed or reviewed the fix. A proposed but untested fix must remain marked as unverified. Do not turn potential risks (gridfs-stream imports, leaked storage secrets, missing token checks, unsigned Content-Type, unvalidated media URLs) into fabricated incidents. If there is no genuine AI failure, leave the audit honest. If an entry needs a remediation commit hash, add the actual hash in a subsequent narrowly scoped audit documentation commit; never invent a hash or amend history to force it into its own commit.
10. Git discipline
Commit each completed task separately, including its status and relevant documentation. Use the repository's existing authorized Git identity. Use meaningful English Conventional Commit messages describing actual changes. Never falsify authorship, claim that AI-assisted work was entirely manual or bypass any applicable course disclosure rule. Preserve truthful required governance and audit records.

Before each commit, check the branch, git status -sb, git diff --check, stage only explicit current-task paths (git add -- ...), review git diff --cached --check and the staged diff, then commit. Check git log -1 --oneline and final status. Do not blindly use git add ., commit unrelated exercises, reset, amend, force-push, change Git identity or create empty commits. Never stage .env files, secrets, node_modules, dist or temporary test reports. Check ignore rules before staging. Commit locally by default. Push only when I explicitly authorize the destination remote and branch; never force-push. If a test or commit fails, resolve it before marking the task done.
11. Definition of done
The exercise is complete when all page 10 and page 12 requirements are implemented and relevant checks pass: authenticated signing with 120-second presigned PUT URLs, direct browser upload without binaries passing through Express, metadata-only MongoDB persistence with verified ownership, HTTP 400 and 401 rejections, zero storage secrets in the client bundle and zero GridFS dependencies. The final README explains the architecture, setup, environment placeholders, R2 CORS, run/test commands, API contracts and live-versus-mocked limitations. The task list accurately reflects completed work and the commit history is atomic. Keep a short Vietnamese defense checklist in chat: why GridFS was removed, the three-step upload flow, short-lived signed URLs, two-tier validation, token-derived identity, media URL ownership checks and secret isolation. Do not move to another exercise without my request.