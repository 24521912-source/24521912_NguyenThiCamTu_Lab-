# Lab 6 - Bonus Homework 4 (Hardening): Task Decomposition

## Scope

A small standalone application in `LAB6/Advanced4` that demonstrates:

1. Server-side media validation based on actual bytes.
2. Explicit security headers and a precise CORS allowlist.
3. Batched, cancellable token streaming with before/after measurements.
4. Accessibility hardening that targets WCAG 2.2 AA.

Earlier exercises and `LAB6/MiniProject` are not modified.

## Architecture decisions

- One npm package: Express 5 API in `server/`, React UI in `web/`.
- In production mode Express serves the built UI, so the CSP protects the real page.
- In development the Vite origin is cross-origin and must be in the CORS allowlist.
- Authentication uses bearer tokens read from environment values. No cookies are used.
- Uploads are server-mediated: one file, 2 MiB maximum, JPEG or PNG only.
- Check order: authenticate, authorize, parse with limits, inspect signature,
  compare declared type, decode, then store.
- Stored names are server-generated UUIDs. Client file names are never used as paths.
- New media is private to its owner until the owner publishes it.
- The token stream is synthetic and deterministic, and is labelled as such in the UI.
- WebP is out of scope and is rejected, because no existing project here requires it.

## Toolchain

| Package | Version | Note |
| --- | --- | --- |
| Node.js | 24.14.0 | Runs server TypeScript directly |
| typescript | 6.0.3 | typescript-eslint 8.77.0 requires < 6.1.0 |
| express | 5.3.0 | |
| helmet | 9.0.0 | |
| cors | 2.8.6 | |
| multer | 2.5.0 | |
| sharp | 0.35.6 | Bounded decode check |
| zod | 4.6.7 | |
| react, react-dom | 19.3.1 | |
| vite | 8.4.6 | |
| vitest | 5.1.2 | |
| eslint | 10.17.0 | |
| @playwright/test | 1.66.1 | |
| @axe-core/playwright | 4.14.1 | |
| web-vitals | 6.2.3 | |

Not used: jsdom 31.3.0 (requires Node >= 24.15 on the 24.x line) and
eslint-plugin-jsx-a11y 6.10.2 (no ESLint 10 peer support). Playwright and axe cover
UI behavior and accessibility rules instead.

## Status summary

| ID | Task | Status |
| --- | --- | --- |
| T01 | Plan and guardrails | Done |
| T02 | Strict toolchain and validated configuration | Done |
| T03 | Express app with authentication and roles | Done |
| T04 | Image signature detection | Done |
| T05 | Guarded upload route | Done |
| T06 | Media ownership and publication | Done |
| T07 | Security headers and CORS | Done |
| T08 | Synthetic token stream endpoint | Done |
| T09 | Token batcher and stream client | Done |
| T10 | Accessible web UI | Done |
| T11 | Browser and accessibility tests | Done |
| T12 | Before/after responsiveness measurement | Done |
| T13 | Deployment check and final documentation | Done |

## Tasks

### T01 - Plan and guardrails

- Status: Done
- Objective: Record scope, decisions, task boundaries and contributor rules.
- Files: `TASK_DECOMPOSITION.md`, `AGENTS.md`, `AI_FAILURE_AUDIT.md`, `Project_rules.md`
- Prerequisites: None
- Acceptance criteria:
  - Every task has criteria, verification commands and a commit message.
  - The audit file contains only a blank template.
- Verification: `git diff --cached --stat` lists only the four files above.
- Verification notes: The staged list holds three of the four files. `AGENTS.md` exists locally
  but is not committed, as the repository owner prefers.
- Commit: `docs(advanced4): define hardening plan and guardrails`

### T02 - Strict toolchain and validated configuration

- Status: Done
- Objective: Create the package, strict checks and a Zod-validated environment.
- Files: `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`,
  `vitest.config.ts`, `.gitignore`, `.env.example`, `server/config.ts`,
  `tests/config.test.ts`
- Prerequisites: T01
- Acceptance criteria:
  - Strict TypeScript and ESLint pass without disabled rules.
  - Missing or weak tokens, invalid origins and wildcard origins are rejected at startup.
  - `.env`, `node_modules`, build output and stored media are ignored by Git.
- Verification: `npm run lint`, `npm run typecheck`, `npm test`
- Verification notes: lint, typecheck and test (19 tests) pass. The tests also show that
  the placeholders of `.env.example` are rejected and that a rejected token is never
  printed.
- Commit: `build(advanced4): add strict toolchain and validated config`

### T03 - Express app with authentication and roles

- Status: Done
- Objective: Provide the app factory, bearer authentication, roles and safe errors.
- Files: `server/app.ts`, `server/auth.ts`, `server/errors.ts`, `server/index.ts`,
  `tests/helpers.ts`, `tests/auth.test.ts`
- Prerequisites: T02
- Acceptance criteria:
  - Missing or invalid credentials return 401; an insufficient role returns 403.
  - Token comparison is constant-time.
  - Error responses are JSON and expose no stack trace or internal path.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- auth`
- Verification notes: lint, typecheck and test auth (11 tests) pass, and the started
  server answers 401 without a token. `package.json` and `package-lock.json` also changed,
  because Express is added here. The digests of all users are compared with
  `timingSafeEqual` without an early exit; no timing measurement was made.
- Commit: `feat(auth): add bearer authentication and role checks`

### T04 - Image signature detection

- Status: Done
- Objective: Detect JPEG and PNG from bytes with a pure function.
- Files: `server/media/signature.ts`, `tests/signature.test.ts`
- Prerequisites: T02
- Acceptance criteria:
  - `FF D8 FF` is detected as JPEG and the full 8-byte PNG signature as PNG.
  - Empty, truncated, renamed-text and unsupported inputs are rejected.
- Verification: `npm run typecheck`, `npm test -- signature`
- Verification notes: lint, typecheck and test signature (13 tests) pass.
- Commit: `feat(media): detect image types from file signatures`

### T05 - Guarded upload route

- Status: Done
- Objective: Accept only authorized, bounded and decodable JPEG/PNG uploads.
- Files: `server/media/upload.ts`, `server/media/store.ts`, `server/app.ts`,
  `tests/upload.test.ts`
- Prerequisites: T03, T04
- Acceptance criteria:
  - Authentication and role checks run before the multipart body is parsed.
  - Status codes: 400 malformed, missing or extra file; 401; 403; 413 oversized;
    415 unsupported or mismatched type; 422 undecodable image; 503 when the
    concurrent upload cap is reached.
  - Decoding has a pixel limit.
  - Tests prove that every rejected request leaves storage empty.
  - Fixtures are harmless synthetic bytes.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- upload`
- Verification notes: lint, typecheck and test upload (23 tests) pass, with images
  generated in the tests. The unfinished requests in the tests show that 401 and 403 are
  sent before the body arrives. `server/index.ts` also changed: a request must finish
  within 60 seconds, so that slow uploads cannot hold the upload slots.
- Commit: `feat(media): add bounded upload route with byte validation`

### T06 - Media ownership and publication

- Status: Done
- Objective: Prevent unsafe references and access to unapproved media.
- Files: `server/media/routes.ts`, `server/media/store.ts`, `server/app.ts`,
  `tests/media-access.test.ts`
- Prerequisites: T05
- Acceptance criteria:
  - Only valid UUID identifiers reach storage; traversal attempts are rejected.
  - Only the owner can read or publish unpublished media.
  - Other users receive 404, so the existence of private media is not disclosed.
  - The response content type comes from server metadata.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- media-access`
- Verification notes: lint, typecheck, test media-access (13 tests) and test upload pass.
  Published media is readable by every signed-in user, not by anonymous visitors, because
  the plan does not ask for public access.
- Commit: `feat(media): enforce ownership and explicit publication`

### T07 - Security headers and CORS

- Status: Done
- Objective: Apply an explicit Helmet policy and an exact CORS origin allowlist.
- Files: `server/security.ts`, `server/app.ts`, `tests/security.test.ts`
- Prerequisites: T03
- Acceptance criteria:
  - CSP starts from `default-src 'none'` and has no wildcard, `unsafe-inline` or
    `unsafe-eval` source.
  - `X-Content-Type-Options: nosniff` is present on success and error responses.
  - HSTS has explicit `off`, `basic` and `preload` modes and is off by default locally.
  - Allowed preflight requests succeed; unlisted origins are rejected.
  - The app's own origin works, and CORS credentials are not enabled.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- security`
- Verification notes: lint, typecheck and test security (19 tests) pass over local HTTP.
  Origins that are not listed get 403 before authentication. The Helmet 9 changelog was
  checked for breaking changes. Real HTTPS behavior is not verified here (see T13).
- Commit: `feat(security): add explicit headers and cors allowlist`

### T08 - Synthetic token stream endpoint

- Status: Done
- Objective: Stream deterministic tokens with bounded parameters and cancellation.
- Files: `server/stream.ts`, `server/app.ts`, `tests/stream.test.ts`
- Prerequisites: T03
- Acceptance criteria:
  - The endpoint requires authentication and validates parameters with Zod.
  - Identical parameters produce identical ordered output and a completion event.
  - A deterministic mid-stream error scenario is available.
  - Client disconnection stops token production.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- stream.test`
- Verification notes: lint, typecheck and test stream.test (15 tests) pass. Timers on the
  development computer fire about every 15 ms, so tokens arrive in small groups; the
  elapsed time decides how many are due, which keeps the requested rate.
- Commit: `feat(stream): add deterministic synthetic token stream`

### T09 - Token batcher and stream client

- Status: Done
- Objective: Batch chunks per animation frame without losing or reordering text.
- Files: `web/src/stream/tokenBatcher.ts`, `web/src/stream/streamClient.ts`,
  `tests/token-batcher.test.ts`, `tests/stream-client.test.ts`
- Prerequisites: T08
- Acceptance criteria:
  - Many chunks in one frame cause one flush, in the original order.
  - Completion flushes all remaining text.
  - Cancellation removes the scheduled callback and ignores later chunks.
  - The client handles events split across network chunks and validates them with Zod.
- Verification: `npm run lint`, `npm run typecheck`, `npm test -- token-batcher stream-client`
- Verification notes: lint, typecheck and test token-batcher stream-client (17 tests)
  pass. The batcher tests use a controlled animation frame; the client tests include three
  runs against the real Express endpoint.
- Commit: `feat(stream): batch tokens per animation frame`

### T10 - Accessible web UI

- Status: Done
- Objective: Build the sign-in, upload and streaming views and serve them from Express.
- Files: `web/index.html`, `web/src/main.tsx`, `web/src/App.tsx`,
  `web/src/UploadPanel.tsx`, `web/src/StreamPanel.tsx`, `web/src/styles.css`,
  `vite.config.ts`, `server/app.ts`, `package.json`, `package-lock.json`
- Prerequisites: T06, T07, T09
- Acceptance criteria:
  - Baseline and batched modes use the same stream source and the same output view.
  - Batched updates use `startTransition`; restart and unmount abort the active stream.
  - Streamed content is rendered as text, never as HTML.
  - Controls are semantic and labelled, with linked errors and visible focus.
  - Status changes are announced; individual tokens are not.
  - Light and dark themes are supported, with touch targets of about 44x44 CSS pixels.
  - The production page loads with no CSP violation.
- Verification: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  then a manual check of the locally served production build
- Verification notes: lint, typecheck, test (130 tests) and build pass. The production
  build was checked in Chromium at 1000 px light and 320 px dark: sign-in, upload, publish
  and streaming work, nothing overflows, and there is no CSP violation. The first build
  caused one (`script-src eval`): Zod probes for eval when the first object schema is
  created, before the `jitless` setting was applied. `web/src/zod.ts` now applies it
  first. The development mode was checked across origins. Files added to the list:
  `web/src/api.ts`, `web/src/zod.ts`, `web/public/favicon.svg`; `eslint.config.js` and
  `tsconfig.json` changed for React. The default ports are now 4640 and 5640, because 4400
  and 5173 are used by other exercises.
- Commit: `feat(web): add accessible upload and streaming interface`

### T11 - Browser and accessibility tests

- Status: Done
- Objective: Verify real browser behavior against the production build.
- Files: `playwright.config.ts`, `e2e/stream.spec.ts`, `e2e/upload.spec.ts`,
  `e2e/accessibility.spec.ts`, `package.json`; UI files only if a test finds a defect
- Prerequisites: T10
- Acceptance criteria:
  - Tests cover completion, error, cancel, rapid restart and responsive input.
  - Upload and streaming work with the keyboard only, and focus is preserved.
  - axe reports no WCAG A/AA violation in light and dark themes.
  - Target sizes and a 320 CSS pixel wide layout are checked.
- Verification: `npm run build`, `npm run test:e2e`
- Verification notes: lint, typecheck, test (130 tests), build and test:e2e (19 tests)
  pass in Chromium. Every browser test also fails on a CSP violation or an uncaught page
  error. Two deliberate defects were tried and then reverted: removing the `jitless`
  setting and not aborting the previous run; the tests caught both. The automated checks
  do not replace a test with a real screen reader. `e2e/fixtures.ts` was added to the
  listed files.
- Commit: `test(e2e): cover streaming keyboard and accessibility`

### T12 - Before/after responsiveness measurement

- Status: Done
- Objective: Compare baseline and batched rendering under one repeatable scenario.
- Files: `web/src/metrics.ts`, `web/src/StreamPanel.tsx`, `e2e/performance.spec.ts`,
  `docs/PERFORMANCE.md`, `package.json`
- Prerequisites: T11
- Acceptance criteria:
  - Both modes use identical tokens, rate, interactions and browser settings.
  - The baseline is a realistic per-token update, not an artificially slowed version.
  - Runs are repeated and report update counts and INP values from `web-vitals`.
  - The report contains only values measured on the author's computer and labels them
    as synthetic lab data, not real-user INP or percentiles.
- Verification: `npm run build`, `npm run test:perf`
- Verification notes: lint, typecheck, test (130 tests), build, test:e2e (19 tests) and
  test:perf (10 runs) pass. Batching reduced the state updates from 5000 to a median of
  257, but INP did not improve: the medians are 56 ms (baseline) and 64 ms (batched), both
  below 200 ms. The reasons are in `docs/PERFORMANCE.md`. `web/src/main.tsx`,
  `playwright.config.ts` and `package-lock.json` also changed.
- Commit: `perf(stream): record batched rendering evidence`

### T13 - Deployment check and final documentation

- Status: Done
- Objective: Document what is verified, what is not, and how to reproduce it.
- Files: `scripts/check-headers.ts`, `README.md`, `docs/SECURITY.md`,
  `AI_FAILURE_AUDIT.md`, `TASK_DECOMPOSITION.md`, `package.json`
- Prerequisites: T12
- Acceptance criteria:
  - If an authorized HTTPS deployment exists, its real headers are checked and recorded.
  - Otherwise real HTTPS enforcement is recorded as unverified.
  - Preload-list inclusion is never claimed from a header alone.
  - Trust boundaries, limitations and a defense checklist are documented.
  - Audit entries describe only genuine incidents.
- Verification: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run test:e2e`; `npm run check:headers -- <https-url>` if deployed
- Verification notes: lint, typecheck, test (130 tests), build and test:e2e (19 tests)
  pass after a clean `npm ci`, and npm audit reports no vulnerability. There is no HTTPS
  deployment, so real HTTPS enforcement is unverified. `check:headers` was only tried
  through a temporary local TLS proxy: it passes in `preload` mode and fails when HSTS is
  off. `AI_FAILURE_AUDIT.md` is unchanged, because the student writes its entries.
  `docs/PERFORMANCE.md` got one corrected sentence.
- Commit: `docs(advanced4): document verification and limitations`