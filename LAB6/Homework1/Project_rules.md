Project Rules — Lab 6, Homework 1
1. Project scope
This project is the full-stack #JusticeForHimassTanVuu Media Social Platform from Lab 6 Homework 1. It is an evidence-sharing feed with incident stories, accessible post cards, authenticated media submissions, optimistic updates and real-time synchronization.

The main requirements are in Lab 6 slide 19 (HW1), supported by slides 7–12, 23–25 and 30. The media-platform code contract on slide 30 is labelled "Homework 4" in the deck, but slide 19 explicitly references it. Use its media-platform requirements for HW1. Homework 2's MCP server and Homework 3's career/observability project are outside this scope.

Keep the application small, coherent and easy to explain. Use neutral demo data and clearly labelled sample stories; do not present unverified claims about real people as established facts.
2. Technology and project structure
- Frontend: React 19, Vite, TypeScript strict mode, Zod, Firebase v10+ modular client SDK, Pusher JS and CSS.
- Backend: Express 5, TypeScript strict mode, Mongoose 8, MongoDB, Firebase Admin SDK, Zod and Pusher server SDK.
- Storage: one supported direct-upload provider. Prefer Cloudinary signed image uploads with native browser FormData; alternatively use R2/S3 presigned PUT if suitable configuration already exists.
- Verification: ESLint, TypeScript checks, Vitest, Playwright and relevant GitHub Actions checks.
- Use npm and the lockfile. Keep frontend and backend boundaries explicit. Retain the existing directory structure when practical instead of rebuilding a working project unnecessarily.
- Use English for code, comments, variable names, UI text, tests, technical documentation and Git commit messages.
3. Planning and task completion
Maintain an English TASK_DECOMPOSITION.md with small, verifiable tasks. Each task records its ID, objective, affected paths, prerequisites, acceptance criteria, verification commands, status and proposed commit message.

Choose the task breakdown based on the actual repository, not on task IDs copied from another exercise. Cover repository setup, shared data contracts, authentication, the API and data model, the feed interface, signed media upload, real-time updates, verification and final documentation. Combine or split these areas when doing so makes the work easier to verify.

Complete one task before starting the next. Keep the task status accurate. Update it only when its acceptance criteria have actually been checked. Record blocked or partially verified external integrations honestly.

Every completed task must have a meaningful atomic Git commit that includes its implementation, relevant tests and task-status update. Keep unrelated changes out of that commit. Do not rewrite previous commits to make the history look cleaner.
4. Frontend
- Mount React using createRoot from react-dom/client and keep StrictMode enabled. Check that the mount container exists.
- Enable TypeScript strict mode. Avoid explicit any, unsafe casts, blanket lint suppression and ignored compiler errors. Use typed components and validate dynamic inputs and network responses with Zod.
- Build a responsive, readable layout with a Stories carousel, evidence upload form and post stream. Use reusable components such as StoriesStrip, EvidenceUploadForm, PostStream and EvidencePostCard.
- Post data includes _id, authorUid, username, caption, mediaUrl and createdAt. Keep client, API, database and Pusher event shapes consistent. Serialize timestamps in ISO format.
- Render posts using stable key={post._id} values on mapped components. Use semantic buttons for Like, Verify and Share, appropriate accessible names and aria-pressed for toggle actions. Clearly distinguish any local demo-only verification toggle from real moderation or verified evidence. Persistent mutations, if implemented, must be protected by the API.
- Provide linked labels, visible focus, keyboard navigation, readable contrast, useful alternative text, accessible error/status messages and approximately 44px touch targets. Use native forms and accessible dialogs where needed. Avoid clickable divs, obsolete HTML and debug output in JSX.
- Include loading, empty, error and pending states, plus a responsive progress indicator for media upload. Prevent double submissions.
- Use optimistic UI responsibly: show a pending item with a stable temporary ID, reconcile it with the actual saved post, and roll it back or mark failure if saving fails. Never display a failed submission as a confirmed post.
5. Authentication and authorization
- Use the modular Firebase client SDK, a stable initialized auth instance and a single lifecycle-managed auth listener. Return the unsubscribe function; typing in a form must not resubscribe the listener. Account for StrictMode's development setup/cleanup behavior.
- Support sign-in and sign-out; registration may reuse an appropriate existing flow. Validate authentication forms with Zod.
- Obtain a fresh Firebase ID token when sending authenticated requests and attach it as Authorization: Bearer <ID_TOKEN>.
- On the server, verify the ID token using Firebase Admin. Missing, malformed, invalid or expired tokens must return HTTP 401. Never treat the presence of a Bearer header as proof of identity.
- Protect all application mutations, including signing and post creation. Authorization and author identity must come from the verified user, not a client-supplied UID. Do not grant moderation authority through a UI toggle.
- Do not use Firebase v8 namespaced APIs. Do not store or log user passwords, ID tokens or Admin credentials.
6. API and database
Use Express 5 async handlers and Mongoose 8. Keep the server configuration, auth middleware, validation, routes and model separated. Use consistent JSON responses and safe error handling.

Minimum API contract:
- GET /api/v2/posts: return the latest posts sorted by newest first, with a reasonable result limit (the reference uses 20).
- POST /api/v2/media/sign: authenticates the user, validates MIME and byte size, and returns short-lived signed upload parameters or a presigned URL.
- POST /api/v2/posts: authenticates the user, validates caption and media reference, verifies the uploaded asset belongs to the expected upload flow, saves metadata and returns the canonical saved post.
The Mongoose Post schema uses the fields in Section 4, timestamps: true, an index on { createdAt: -1 } and an index on authorUid as in the reference. Use server-controlled timestamps/identity; persist CDN references and metadata only, never file binaries.

Validate JSON bodies with Zod and return HTTP 400 for invalid input, HTTP 401 for invalid authentication and appropriate safe errors for failed operations. Keep CORS restricted to the configured frontend origin. Avoid obsolete Mongoose callbacks and ensure database startup errors are handled.
7. Signed direct image uploads
Accept JPEG, PNG and WebP images with a positive size up to 5 MiB (5 * 1024 * 1024 bytes). Validate file inputs before signing and validate the signing request again on the server.

For Cloudinary:
- Use the required POST /api/v2/media/sign endpoint. Generate signed parameters on the server through the Cloudinary SDK, including a server-selected folder/object identity. Keep the timestamp-based signature short-lived within the provider's supported contract (slide 30 illustrates a one-hour window).
- Send the image directly from the browser with native FormData and XMLHttpRequest upload progress. Include only the exact signed fields and public upload parameters returned by the API. Let the browser set the multipart boundary; never set it manually.
- Keep the Cloudinary API secret on the backend. Public cloud name and API key are not secret credentials.
For R2/S3:
- Return a presigned PUT URL and expected public CDN reference; use a short expiry (slide 25 illustrates 120 seconds). Upload the raw File/Blob with the signed Content-Type; do not send FormData to a presigned PUT endpoint.
- Use XMLHttpRequest for real upload progress and configure bucket CORS for the frontend. Keep storage credentials on the backend.
For either provider:
- The application server must not proxy media bytes. Bind authorization to an expected object or asset identity, check trusted storage metadata or authenticated upload confirmation before creating a post, and accept only expected CDN origins/paths. A client-declared MIME or size alone does not prove actual file contents. Enforce provider-side constraints where supported; document any remaining limitations.
- Only create a post after a successful direct upload. Handle HTTP/network failures, expired signatures, validation errors and unsuccessful post creation. Do not simulate real byte progress with a timer.
- Never use GridFS, gridfs-stream, multer-gridfs-storage, local file storage as the upload pipeline, dead Heroku URLs or the Node.js form-data package in browser code.
8. Real-time feed
Use Pusher to publish a canonical saved-post event only after successful persistence. Use one consistent channel/event contract (the slides illustrate posts and inserted).

Validate incoming payloads with Zod. Merge deltas with functional state updates and deduplicate by _id against both confirmed optimistic submissions and incoming events. Do not refetch the complete feed on each event. Handle the race between initial loading, POST responses and Pusher delivery without losing posts or creating duplicates.

On cleanup, unbind the relevant listeners, unsubscribe and disconnect any connection owned by that hook/component. Avoid stale closures and duplicate subscriptions.
9. Environment and secrets
Use environment variables, a placeholder-only .env.example and ignore actual environment files, service-account keys, tokens, local configuration, generated outputs and dependencies. Keep Firebase Admin credentials, database passwords, storage secrets and Pusher server secrets out of frontend variables and Git.

Vite VITE_* values are public browser configuration, not a secret store. Reuse existing Firebase web configuration when it belongs to the correct project; verify that server-side Firebase Admin credentials match the same project. Use only configurations and services the project owner is authorized to access.

Fail clearly for missing required configuration. Never invent live credentials or hardcode placeholders into a purportedly working integration. Keep local mocking separate from live configuration.
10. Verification and repository documents
Maintain Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and a concise root AGENTS.md containing the stack, setup commands, code boundaries and verification commands. Preserve any existing repository-level rules and other exercises. Update README near completion with architecture, installation, environment placeholders, run/test commands, implemented features and honest limitations.

Run the applicable lint, strict typecheck, Vitest, Playwright and production build checks. Include a scoped GitHub Actions workflow for reproducible checks where appropriate. Test at least:
- Valid and invalid Zod data; auth rejection with 401; invalid size/MIME with 400; protected post creation; server-controlled author identity and errors.
- Upload lifecycle, actual progress handling, upload failure, failed post save and optimistic rollback.
- Initial feed loading, delta deduplication, arrival-order races and subscription cleanup.
- Accessible Stories navigation and post actions, keyboard use, form validation and error states. Check browser console warnings/errors.
Use deterministic mocks or emulators for automated checks without real secrets. Mock tests are not proof of a working deployed provider. Verify live integrations separately when real services are available; record what was and was not tested. Keep security checks meaningful and never claim full accessibility compliance from a limited automated test.

Maintain factual audit entries in the required journal: original prompt, exact faulty output, architectural root cause and manually verified correction with test results and actual commit reference. Do not invent incidents, verification results or commit hashes.
11. Git discipline and definition of done
Before committing, review status and diffs, run relevant checks, stage explicit current-task paths, review the staged diff and confirm the commit. Never commit actual .env files, keys, tokens, dependency folders, build artifacts, local notes or unrelated changes. Do not use destructive resets, amend unrelated history, force-push or empty commits.

HW1 is complete when an authenticated user can submit an allowed image directly to storage, save its metadata through the protected API, see the accessible feed update without duplicates, and use the interface without console errors. The expected structure, security rules, automated verification, task history and documentation must be present. Any unverified integration must be identified rather than described as passing.