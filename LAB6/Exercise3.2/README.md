# Lab 6, Exercise 3.2 — Job-Winning Web Developer Skills & Live Defense

Interview practice for Lab 6, pages 16, 18, 28 and 29. Page 16 is a career-awareness slide, not an
application specification, so this exercise contains no app. It contains:

- **Runnable exercises:** small local fixtures with regression tests for the four interview challenges on page 28 (`src/`, `tests/`).
- **Written career notes:** the six-skill checklist below.
- **Student-performed practice:** the 90-second review drill and the three-minute defense outline. These are prompts for the student to answer aloud. No oral result is recorded here.

Every intentionally broken function is labeled `PLANTED INTERVIEW DEFECT` in the source. Planted
defects are practice material, not AI failures. Genuine AI generation failures from this exercise are in
`AI_FAILURE_AUDIT.md`.

## Setup and commands

Requirements: Node.js 24 and npm 11 (verified with Node 24.14.0 and npm 11.9.0). No credentials or network services are needed.

```powershell
Set-Location LAB6/Exercise3.2
npm ci
npm run typecheck
npm run lint
npm run test                                              # all challenges
npm run test -- tests/challenge-a                         # A: uploads
npm run test -- tests/challenge-b                         # B: optimistic race
npm run test -- tests/challenge-c                         # C: MCP output contract
npm run test -- tests/challenge-d/httpClient.test.ts      # D1: response.ok
npm run test -- tests/challenge-d/useEventCounter.test.tsx # D2: stale closure / effect lifecycle
npm run test -- tests/challenge-d/requestValidation.test.ts # D3: req.body validation
node src/challenge-c/protocol.ts                          # optional: run the stdio MCP fixture (Ctrl+C to stop)
```

## Versions (checked against the npm registry on 2026-12-14)

| Package | Version | Note |
| --- | --- | --- |
| `react`, `react-dom` | 19.3.1 | Hooks for Challenges B and D. |
| `express` | 5.3.0 | Upload and request-validation fixtures. |
| `multer` | 2.5.0 | See the advisory note under Challenge A. |
| `@modelcontextprotocol/server`, `/client` | 2.5.0 | Split v2 SDK, as in Exercise 2.1. |
| `zod` | 4.6.7 | Imported as `zod/v4`. |
| `typescript` | 6.0.x | 7.0.2 is `latest`, but `typescript-eslint` 8.75.0 supports `<6.1.0`. |
| `vitest` / `jsdom` / `@testing-library/react` | 5.1.2 / 31.3.0 / 16.3.3 | Unit and hook tests. |

`npm audit` reported 0 vulnerabilities after each install.

## Six job-winning skills checklist (page 16)

The figures on page 16 (for example "69.3% of developers encounter plausible but incorrect AI code",
"-19% entry-level hiring", "48% of tech leads") are **slide-reported claims**. They are not independently
verified, current hiring data.

| # | Skill | Concrete evidence in Lab 6 | Can I explain it? |
| --- | --- | --- | --- |
| 1 | Strict typing and runtime schemas | TypeScript only checks at compile time; Zod checks data at runtime. See `fetchJson` (response schema) and `createReelBodySchema` (request body) in this exercise, and the validated Pusher events in Exercise 0.2. | [ ] |
| 2 | Modern React / Vite / server-client boundaries | React 19 functional updates and effect cleanup (Challenges B and D2), React 19 + Vite in Exercises 0.2 and 3.1. Next.js 16 Server vs Client Components are a comparison topic only; no Next.js migration was made. | [ ] |
| 3 | Backend and security | Express 5 async handlers, Multer limits and magic bytes (Challenge A, Exercise 1.2), short-lived presigned upload URLs (Exercise 1.1/1.2). PostgreSQL and OAuth 2.1 are career topics only; no database or OAuth server was added. Also review XSS (escape output, no `dangerouslySetInnerHTML` with user data), CSRF (SameSite cookies, tokens) and Firebase Security Rules (server-side authorization, never client-only checks). | [ ] |
| 4 | CI/CD and observability | Vitest units, Playwright E2E and the verification gates in Exercise 3.1, protocol tests in Exercise 2.1. Sentry and OpenTelemetry are concepts here: error tracking with releases/source maps, and traces/metrics/logs with context propagation. No observability service was configured. | [ ] |
| 5 | AI verification discipline | Strict typecheck and bug-first tests caught real AI mistakes in this exercise (see `AI_FAILURE_AUDIT.md`). Use realistic `Response` objects in fetch mocks, not `{ json: async () => [] }`. | [ ] |
| 6 | MCP tooling and accessibility | MCP v2 `registerTool` with `outputSchema` and `structuredContent` (Challenge C, Exercise 2.1). WCAG 2.2 AA: semantic `<button>` elements, accessible names, keyboard access (Exercises 0.2, 2.1, 2.2). | [ ] |

The last column is for the student to tick after explaining the item aloud without notes.

## Interview challenges (page 28)

### A — Media upload security (`src/challenge-a/upload.ts`)

- **Issue:** An Express 5 upload route with an unbounded or vulnerable Multer setup.
- **Advisory check:** The slide names GHSA-qvfw-j98x-7q72 (file size limit bypass through an async `fileFilter` race, patched in 2.3.0) and says "upgrade to >= 2.3.0". The GitHub Advisory Database also lists GHSA-q7qp-rjg7-q26m (high: a pending async `fileFilter` crashes the process), which was fixed only in **2.5.0**. This exercise uses `multer@^2.5.0` and a synchronous `fileFilter`.
- **Correction of the slide:** a `fileFilter` runs before the file is read, so it **cannot** check magic bytes. It only sees metadata (`mimetype`, `originalname`), and the client controls both.
- **Fix:** `memoryStorage` with `limits: { fileSize, files: 1, fields: 0 }` → synchronous MIME allowlist at intake → after ingestion, `detectImageType()` checks the PNG/JPEG/WebP signature and requires it to match the declared type → only then `store.save()`.
- **Tests:** valid image saved (201); spoofed image bytes, mismatched type and `text/html` rejected (415); oversized file rejected (413); missing file and wrong field rejected (400); nothing invalid persisted. The fixtures are a few synthetic bytes.

### B — Pusher / optimistic update race (`src/challenge-b/useReels.ts`)

- **Issue (`useReelsUnsafe`):** The event handler prepends without deduplication, so the server echo of an optimistic post shows a duplicate card. `addOptimistic` reads render-time state, so two updates in one batch lose one.
- **Fix:** `setReels((prev) => mergeReel(prev, reel))` for both paths, where `mergeReel` returns `prev` unchanged if the `_id` already exists.
- **Tests:** duplicate echo and lost batched update are reproduced on the unsafe hook. The fixed hook handles repeated, reordered and batched events and unsubscribes on unmount.
- **Limitation:** The channel is a local in-memory fixture. No Pusher connection is made.

### C — MCP output contract (`src/challenge-c/`)

- **Issue (`createMismatchedWcagRouteServer`):** `audit_wcag_route` declares an `outputSchema` but returns only text. A logging `console.log` on a stdio server would also corrupt JSON-RPC stdout.
- **Fix:** Return `content` plus schema-valid `structuredContent`. Report unknown routes as recoverable `isError: true` results. Write diagnostics only to stderr (`protocol.ts`).
- **Observed SDK behaviour (v2.5.0):** When a tool with an `outputSchema` returns no `structuredContent`, the server replies `isError: true` with "Output validation error: … has an output schema but no structured content was provided". The test asserts this observed behaviour.
- **Tests:** `InMemoryTransport` with the real SDK client (schema declared, output validated, recoverable error, planted mismatch detected). A spawned stdio process gets raw JSON-RPC frames, and the test checks that every stdout line is JSON-RPC 2.0 and that diagnostics appear only on stderr.
- **Limitation:** The audit data is synthetic. No real page is inspected.

### D — 90-second AI code review (`src/challenge-d/`)

| Defect | Planted fixture | Fix | Tests |
| --- | --- | --- | --- |
| Missing `response.ok` | `fetchJsonUnsafe` returns a 500 error body as data | `fetchJson` throws `HttpError` for non-2xx, wraps network failures in `NetworkError`, passes caller aborts through and validates the body with Zod | 200, 400, 401, 500, network error, abort, wrong payload |
| Stale closure / effect lifecycle | `useEventCounterUnsafe` sticks at 1 and leaks listeners (no cleanup) | `useEventCounter` uses `setCount((c) => c + 1)` and returns the unsubscribe function | repeated events, StrictMode (`reactStrictMode: true`), rerenders, unmount, source change |
| No runtime validation of `req.body` | `createReelsAppUnsafe` passes any JSON to the service | `createReelBodySchema.safeParse(body)` → 400 with field errors, service never called | valid, missing field, wrong type, empty, bad enum, extra field, path-like id, array, malformed JSON |

#### 90-second review drill (student-performed)

Open `src/challenge-d/httpClient.ts`, `useEventCounter.ts` and `requestValidation.ts`, set a 90-second
timer and read only the `*Unsafe` functions. Say aloud: (1) the defect, (2) the user-visible failure, and
(3) the fix and the test that proves it. Compare your answer with the table afterwards.

## Three-minute live defense outline (page 18)

Answer in your own words. The bullets are prompts, not a script.

1. **Minute 1: Architectural scoping (no AI)**
   - Upload boundary: size limits, intake metadata filter vs post-ingestion magic bytes, validate before persistence.
   - Why GridFS was dropped, and how short-lived presigned URLs bound to a content type stop arbitrary server writes.
   - Why the Multer version matters (2.5.0 vs the slide's 2.3.0).
2. **Minute 2: Bounded AI debugging (live screen share)**
   - Example injected faults: the duplicate-event race (B) or an MCP tool with an invalid schema or output (C).
   - Ask the AI to locate the fault, critique its explanation, then run the focused test command yourself.
   - Use an `AI_FAILURE_AUDIT.md` entry as evidence that AI output was checked, not trusted.
3. **Minute 3: Ownership and defense**
   - Walk through `git log --oneline` for this exercise: one Conventional Commit per task.
   - Justify the choices: `unknown` + Zod at trust boundaries, functional state updates, effect cleanup, `isError` vs protocol errors, stdout reserved for JSON-RPC.

Short terminology: *magic bytes* = chữ ký tệp; *stale closure* = closure giữ state cũ; *optimistic update* = cập nhật lạc quan; *structured content* = nội dung có cấu trúc.

## Verification results (automated, 2026-12-14)

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| `npm run lint` | Passed, 0 problems |
| `npm run test` | 7 files, 51 tests passed |
| `npm audit` | 0 vulnerabilities |

Per-challenge results: A 9, B 9, C 7, D1 8, D2 6, D3 12 tests passed.

**Oral defense practice:** not performed yet, so it is ungraded. The student records their own practice separately.

## Limitations

- All realtime channels, event sources, routes and stores are local fixtures. No Pusher, browser audit, database or object storage is used.
- `fetch` is mocked in HTTP client tests with real `Response` objects. Upload and validation tests use a real Express server on loopback.
- The MCP stdio test drives the server with raw JSON-RPC frames using protocol version `2025-11-25`. The 2026 `server/discover` path is not exercised.
- No Next.js, PostgreSQL, OAuth 2.1, Sentry or OpenTelemetry code is included. These are written notes only.
