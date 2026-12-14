# Lab 6 — Exercise 1.2: Express 5 Signing API & Multer Security

This exercise hardens the Exercise 1.1 presigned-upload application. The work covers the six requirements on Lab 6, page 11:

1. Mongoose with promise-based calls and no Mongoose 5 callbacks or legacy connection flags.
2. Express 5 async handlers with centralized error middleware.
3. A strict, indexed `Post` schema with timestamps.
4. Short-lived presigned upload URLs that are bound to the expected Content-Type.
5. A patched Multer release for small in-memory avatar uploads.
6. A 5 MiB avatar limit and magic-byte validation.

## Architecture

```
Browser ──JSON { mimeType, size }──▶ Express  POST /api/v2/media/sign   (Firebase token, Zod)
        ◀── { uploadUrl, publicUrl } ──┘        (SigV4 URL, 120 s, signs content-type + content-length)
Browser ──raw File bytes, PUT──────────▶ Cloudflare R2 (Express never sees post media)
Browser ──JSON { caption, mediaUrl }──▶ Express  POST /api/v2/posts      (HEAD check → MongoDB metadata)

Browser ──multipart avatar (≤ 5 MiB)──▶ Express  POST /api/v2/users/me/avatar
                                         auth → Multer memoryStorage → magic bytes → R2 putObject
```

| Path | Post media | Avatar |
|---|---|---|
| Bytes travel | Browser → R2 directly (presigned PUT) | Browser → Express memory → R2 |
| Multer | Not used | `single('avatar')` on this route only |
| Size control | Zod check on the declared size; `content-length` is signed; HEAD size checked before the post is saved | Multer `fileSize` = 5 × 1024 × 1024 |
| Type control | Zod allowlist; `content-type` is signed; HEAD Content-Type must match the key extension | Declared MIME allowlist plus binary signature check |

## Project layout

```
client/   React 19 + Vite client inherited from Exercise 1.1 (Firebase sign-in, direct upload form)
server/   Express 5 + TypeScript API
  src/app.ts                    application factory, route mounting, error middleware registration
  src/middleware/errors.ts      HttpError, Zod parseInput, centralized error handler
  src/middleware/auth.ts        Firebase Bearer ID-token check (identity comes from the token only)
  src/models/Post.ts            strict Post schema, timestamps and indexes
  src/routes/media.ts           POST /api/v2/media/sign
  src/routes/posts.ts           GET/POST /api/v2/posts, verification of the stored upload
  src/routes/avatar.ts          POST /api/v2/users/me/avatar (Multer)
  src/media/imageSignature.ts   JPEG/PNG/WebP magic-byte and completeness checks
  src/storage/r2.ts             R2 signer, HEAD and server-side put
compose.yaml                    local MongoDB 8 + RustFS (S3-compatible R2 stand-in)
dev/                            bucket policy and CORS applied to the local storage
```

## Setup

Requirements: Node.js 22 or newer (tested on 24.14.0) and npm 11.

```powershell
cd server; npm ci; Copy-Item .env.example .env   # then fill in server-only values
cd ..\client; npm ci; Copy-Item .env.example .env  # public Firebase web settings only
```

### Server environment (`server/.env`, never committed)

| Variable | Purpose |
|---|---|
| `PORT` | API port, default 4000 |
| `MONGODB_URI` | MongoDB connection string |
| `FIREBASE_PROJECT_ID` | Firebase project used to verify ID tokens (no service-account key needed) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 S3 API token scoped to one bucket |
| `STORAGE_ENDPOINT` | Optional S3 endpoint override, e.g. `http://127.0.0.1:9000` for local RustFS; one of `R2_ACCOUNT_ID` or `STORAGE_ENDPOINT` is required |
| `UPLOAD_URL_TTL_SECONDS` | Presigned URL lifetime, default 120, rejected outside 1–300 |
| `CDN_BASE_URL` | Public base URL serving the bucket, without a trailing slash |

The client only uses `VITE_FIREBASE_*` public web configuration. No secret is ever placed under `VITE_*`.

### Local storage without a Cloudflare account

`compose.yaml` starts MongoDB 8 and [RustFS](https://github.com/rustfs/rustfs), an S3-compatible server. A one-shot `storage-init` job then creates the bucket `lab6-media`, allows anonymous reads (like a public R2 bucket) and applies `dev/storage-cors.json`. The signing, HEAD and avatar code is unchanged; only the endpoint differs.

```powershell
docker compose up -d   # from Exercise1.2; ports 27017, 9000 and 9001 on 127.0.0.1
```

The services use the same ports as the Exercise 1.1 stack. If that stack is already running, either reuse it (Exercise 1.2 uses the `lab6_ex12` database, and object keys are random UUIDs) or stop it first. Put these local development values in `server/.env`; they are the credentials from `compose.yaml`, not secrets:

```dotenv
R2_ACCOUNT_ID=
STORAGE_ENDPOINT=http://127.0.0.1:9000
R2_ACCESS_KEY_ID=lab6-dev-access
R2_SECRET_ACCESS_KEY=lab6-dev-secret-change-me
R2_BUCKET=lab6-media
CDN_BASE_URL=http://127.0.0.1:9000/lab6-media
```

The client accepts plain `http` storage URLs only on loopback hosts (`localhost`, `127.0.0.1`, `[::1]`). Every other host must use HTTPS.

`dev/storage-cors.json` allows the Vite origins on ports 5173 and 5174, because Vite moves to 5174 when the Exercise 1.1 client already uses 5173. The rule is applied by `storage-init`. When RustFS is already running from the Exercise 1.1 stack, apply it to the shared `lab6-media` bucket with `PutBucketCors`. Otherwise the browser PUT fails its CORS preflight with 403 and the UI shows "Network error while uploading to storage."

### Commands

| Directory | Command | Purpose |
|---|---|---|
| server | `npm run dev` | Start the API with tsx watch (requires a reachable MongoDB) |
| server | `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` | Checks |
| server | `$env:LIVE_R2='1'; npx vitest run tests/live; Remove-Item Env:LIVE_R2` | Opt-in live check against the configured storage, R2 or local RustFS (writes and deletes one 16×16 PNG) |
| client | `npm run dev` | Vite dev server; proxies `/api` to `127.0.0.1:4000` |
| client | `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` / `npm run test:e2e` | Checks |

## API

All error responses are JSON: `{ "error": string, "issues"?: object, "code"?: string }`. Stack traces and internal messages are never returned.

| Method & path | Auth | Request | Success | Failures |
|---|---|---|---|---|
| `GET /api/health` | — | — | 200 `{ status: "ok" }` | — |
| `POST /api/v2/media/sign` | Bearer | JSON `{ mimeType: image/jpeg\|png\|webp, size: 1..5242880 }` | 200 `{ uploadUrl, publicUrl }` | 401, 400 (Zod / malformed JSON), 413 (body > 16 KB) |
| `POST /api/v2/posts` | Bearer | JSON `{ caption: 1..500 chars, mediaUrl }` | 201 post DTO | 401; 400 (foreign/invalid URL, missing/empty/oversized/mismatched object); 409 (media already posted); 502 (storage HEAD failed) |
| `GET /api/v2/posts[?authorUid=]` | — | optional `authorUid` | 200 newest 20 posts | 400 (unknown or repeated query parameters) |
| `POST /api/v2/users/me/avatar` | Bearer | `multipart/form-data` with exactly one `avatar` file | 201 `{ avatarUrl, mimeType, size }` | 401; 415 (not multipart, declared type not allowed, bytes not a complete JPEG/PNG/WebP, content ≠ declared type); 413 (> 5 MiB); 400 (missing/empty file, wrong field, extra parts, malformed multipart); 503 (more than 4 avatar uploads in flight) |

## Security controls

- **Express 5 errors.** Async route handlers and middleware throw `HttpError` or let promises reject. Express 5 forwards the rejection to one four-argument `errorHandler`, registered after all routes. That handler maps `HttpError`, body-parser 400/413 and `MulterError`, logs anything unexpected on the server and answers with a generic 500. If headers were already sent, it delegates to Express.
- **Authentication.** `requireAuth` verifies the Firebase ID token with Firebase Admin before any validation, signing, parsing or persistence takes place. `authorUid` and `username` come only from the verified token, and strict Zod bodies reject client-supplied author fields.
- **Mongoose.** `await mongoose.connect()` runs before `listen`. No callbacks or legacy flags remain, and the process disconnects on SIGINT/SIGTERM. The schema uses `strict: 'throw'` and `timestamps: true`, and has these indexes:
  - `{ createdAt: -1 }` for the global feed;
  - `{ authorUid: 1, createdAt: -1 }` for the author feed;
  - a unique `mediaUrl` index, so one upload cannot back two posts.
- **Presigned URLs.** The R2 SigV4 URL for `PutObjectCommand` uses `signableHeaders: content-type, content-length` and expires after 120 s by default (never more than 300 s). Keys have the form `media/<uid>/<uuid>.<ext>` and never use client filenames. Signed URLs are not logged or persisted.
- **Post persistence.** The `mediaUrl` must be exactly `CDN_BASE_URL/media/<own uid>/<uuid>.<ext>`. The object must exist (HEAD), be non-empty and at most 5 MiB, and carry an allowed Content-Type that matches the key extension. The URL is stored as rebuilt from the verified key.
- **Avatar ingestion.** The route uses `multer@2.5.0`, which fixes GHSA-qvfw-j98x-7q72 (fixed in 2.3.0) and every later advisory up to GHSA-q7qp-rjg7-q26m (fixed in 2.5.0):
  - `memoryStorage`, mounted only on this route;
  - limits: `fileSize` 5 MiB, `files` 1, `fields` 0, `parts` 1, `headerPairs` 20, plus small field limits;
  - a synchronous `fileFilter`;
  - a concurrency cap of 4, which bounds buffered memory to about 20 MiB;
  - binary checks for JPEG (SOI/EOI), PNG (signature/IHDR/IEND) and WebP (RIFF/WEBP/VP8 chunk and RIFF length).

  Rejected uploads never reach `storage.putObject`.

## Verification results (2026-12-14)

| Check | Result |
|---|---|
| Server lint, strict typecheck, build | Passed |
| Server Vitest | 124 passed, 3 skipped (opt-in live storage suite) |
| Live storage suite against local RustFS (`LIVE_R2=1`) | 3 passed: matching PUT stored; changed Content-Type → 403; changed body length → 403 |
| Client lint, typecheck, build | Passed |
| Client Vitest | 35 passed |
| Client Playwright E2E (mocked Firebase/API/storage) | 7 passed |
| `npm audit` (server and client) | 0 vulnerabilities |
| Built server smoke run (in-memory mongod, placeholder R2) | `/api/health` 200; unauthenticated sign/avatar requests 401 |
| Built server against local Docker MongoDB + RustFS | `/api/health` 200, `GET /api/v2/posts` 200; the real Firebase Admin verifier rejects a forged token with 401 |

What the tests actually prove:

- **MongoDB tests** run a real `mongod` binary through `mongodb-memory-server`, including `explain()` checks that confirm which index each feed query uses.
- **Firebase and R2 are mocked** in the HTTP tests.
- **Signature tests** are local HMAC computations. They show that changing only the Content-Type or only the size changes `X-Amz-Signature`. They do not prove that live R2 rejects the request.

## Limitations and unverified items

- **Mongoose version.** The lecture names Mongoose 8. The latest 8.x release (8.24.13) depends on `mongodb@6.20.0`, which `npm audit` flags with GHSA-qmhq-mh7j-xr7c (critical). That advisory is fixed only in driver 7.8.0, which Mongoose 8 cannot use. The project therefore stays on Mongoose 9.13.4 (driver 7.9.1). It has the same promise-only API and no callback overloads.
- **Not verified live.** These were not available or not run:
  - a full browser upload with a real Firebase ID token (only rejection of a forged token was checked);
  - Cloudflare R2 itself. Content-Type and length enforcement was verified against local RustFS, an S3-compatible stand-in, not against R2.

  `tests/live/r2.live.test.ts` repeats the check against R2 once approved credentials exist.
- **No content-safety guarantee.** HEAD metadata and magic bytes identify a format, not safe content. A presigned PUT stores whatever bytes match the signed headers, so direct uploads are not decoded or scanned. Avatar checks verify structure markers only, and JPEGs with trailing data after EOI are rejected.
- **Per-process limit.** The avatar concurrency limit applies to a single process. Running several instances would need a shared limiter.
- **Graceful shutdown.** The SIGINT/SIGTERM handler was not exercised on Windows, where the test harness terminates the process directly.
- **Avatar storage only.** Avatar URLs are returned but not linked to a user profile. A user model belongs to later sprints.
