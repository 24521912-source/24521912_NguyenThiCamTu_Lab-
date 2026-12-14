# Lab 6 — Exercise 1.1: Replacing Legacy GridFS with Presigned Storage

An authenticated image upload pipeline that replaces GridFS. Image files go **directly from
the browser to Cloudflare R2** through a short-lived presigned PUT URL. Express only signs
requests and stores lightweight post metadata in MongoDB.

| Layer | Technology |
|---|---|
| Client | React 19 (`createRoot` + `StrictMode`), Vite 7, TypeScript strict, Zod 4, Firebase Auth modular SDK 13 |
| Server | Express 5, TypeScript strict (NodeNext), Zod 4, Firebase Admin 14, AWS SDK v3 S3 client + presigner, Mongoose 9 |
| Storage | Cloudflare R2 (S3-compatible API), served through a public CDN URL |
| Tests | Vitest + Testing Library, Supertest, mongodb-memory-server, Playwright (Chrome) |

No `gridfs-stream`, `multer-gridfs-storage`, `multer` or Node `form-data` dependency is used.

## Architecture

```
Browser                         Express 5 API                    Cloudflare R2        MongoDB
   |  1. POST /api/v2/media/sign      |                                |                  |
   |  Bearer <Firebase ID token>      |                                |                  |
   |  { mimeType, size }  ----------> | verify token (Firebase Admin)  |                  |
   |                                  | validate (Zod), random key     |                  |
   |  <------ { uploadUrl, publicUrl }| presign PUT (120 s)            |                  |
   |                                                                   |                  |
   |  2. PUT uploadUrl  (raw File, Content-Type = signed type) ------> |                  |
   |  <----------------------------------------------------- 200 OK    |                  |
   |                                                                   |                  |
   |  3. POST /api/v2/posts           |                                |                  |
   |  Bearer <token> { caption, mediaUrl } -> verify token             |                  |
   |                                  | mediaUrl must be this user's   |                  |
   |                                  | generated key on CDN_BASE_URL  |                  |
   |                                  | HEAD object --------------->   | exists? type? size?
   |                                  | insert metadata --------------------------------> |
   |  <------------------- 201 post   |                                                   |
```

Key decisions:

- **Binary never touches Express.** The API only parses JSON bodies up to 16 KB.
- **Object keys are server-generated**: `media/<uid>/<random UUID>.<ext>`. The uid comes
  from the verified token, and the client cannot choose a key.
- **The signature binds the request.** The presigned URL expires after 120 seconds and signs
  `content-type` and `content-length`, so the PUT must use the validated MIME type and size.
- **Two-tier validation.** The client rejects files that are not JPEG/PNG/WebP or are larger
  than 5 MiB before it asks for a signature. The server applies the same rules again.
- **Post creation is protected.**
  - `mediaUrl` must be exactly a URL that the signing endpoint could have issued to *this* user.
    External hosts, other users' prefixes, query strings and path tricks are rejected.
  - The server sends a `HEAD` request for the object and requires an allowed image content
    type of at most 5 MiB. A failed or missing upload therefore can never become a post.
  - `mediaUrl` is unique, so one upload cannot be posted twice (HTTP 409).
- **Only metadata is stored.** MongoDB holds `authorUid`, `username`, `caption`, `mediaUrl` and
  timestamps. There are no GridFS collections and no binary chunks.

### Presigner pitfalls found and fixed

Both pitfalls were checked by generating URLs locally and are covered by `server/tests/r2.test.ts`:

1. **`ContentType` is not signed by default.** `getSignedUrl` signs only `host` and
   `content-length` unless `signableHeaders` includes `content-type`. Without it, a client
   could upload any content type. The fix is `signableHeaders: new Set(['content-type', 'content-length'])`.
2. **Recent AWS SDK versions presign a CRC32 checksum of the empty body**
   (`x-amz-checksum-crc32`). The real file can never match it. The fix is
   `requestChecksumCalculation: 'WHEN_REQUIRED'` on the `S3Client`.

R2 is addressed with path-style URLs (`forcePathStyle: true`). These URLs stay valid for bucket
names that contain dots.

## Project structure

```
Exercise1.1/
├── compose.yaml                 # local MongoDB 8 + RustFS (S3-compatible R2 stand-in)
├── dev/                         # bucket policy and CORS applied to the local storage
├── client/
│   ├── src/
│   │   ├── auth/                # Firebase init, signIn/signOut/getIdToken, useAuthUser
│   │   ├── components/          # SignInForm, MediaUploadForm
│   │   ├── config/env.ts        # Zod validation of public VITE_* variables
│   │   ├── schemas/             # file rules, sign response, post response
│   │   └── services/            # mediaUpload (sign + XHR PUT), posts (metadata POST)
│   ├── tests/                   # Vitest unit/component tests
│   │   └── e2e/                 # Playwright tests (mocked backend)
│   └── playwright.config.ts
└── server/
    ├── src/
    │   ├── app.ts               # Express app factory (dependency injection for tests)
    │   ├── index.ts             # loads .env, validates config, connects MongoDB, listens
    │   ├── config/              # env.ts (Zod), firebase.ts (ID token verifier)
    │   ├── middleware/auth.ts   # Bearer token guard
    │   ├── models/Post.ts       # Mongoose schema (metadata only)
    │   ├── routes/              # media.ts (sign), posts.ts (create/list)
    │   ├── schemas/media.ts     # MIME type and size rules
    │   └── storage/             # r2.ts (presign + HEAD), mediaKeys.ts (key build/ownership)
    └── tests/
```

## Setup

Prerequisites: Node.js 24 and npm 11. Run the commands below in PowerShell from `Exercise1.1`.

```powershell
cd client; npm ci; cd ..
cd server; npm ci; cd ..
```

### Environment variables

Copy each `.env.example` to `.env` in the same folder. The `.env` files are git-ignored.

**`client/.env`**: public values only. They are bundled into the browser.

| Variable | Description |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase web app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | e.g. `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |

**`server/.env`**: server-only values. Never expose them to the client.

| Variable | Description |
|---|---|
| `PORT` | API port (default `4000`; the Vite dev proxy targets `127.0.0.1:4000`) |
| `MONGODB_URI` | e.g. `mongodb://127.0.0.1:27017/lab6_ex11` |
| `FIREBASE_PROJECT_ID` | Same project as the client. ID-token verification needs no service-account key |
| `R2_ACCOUNT_ID` | Cloudflare account ID (builds `https://<id>.r2.cloudflarestorage.com`) |
| `STORAGE_ENDPOINT` | Optional S3 endpoint override. If set, `R2_ACCOUNT_ID` may stay empty |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 API token with Object Read & Write on the bucket |
| `R2_BUCKET` | Bucket name |
| `CDN_BASE_URL` | Public base URL of the bucket (r2.dev subdomain or custom domain), no trailing slash |

The server refuses to start while any variable is missing or invalid. The error lists the
variable **names** only and never their values.

**Local storage without a Cloudflare account.** `compose.yaml` runs
[RustFS](https://github.com/rustfs/rustfs), an S3-compatible server. A one-shot `storage-init`
job uses the AWS CLI to create the bucket `lab6-media`, allow anonymous reads (like a public R2
bucket) and apply the CORS rule from `dev/storage-cors.json`. The upload code is unchanged: the
server still presigns PUT URLs and checks objects with `HEAD`. Only the endpoint differs.
Use these values in `server/.env` (local development credentials from `compose.yaml`, not secrets):

```dotenv
R2_ACCOUNT_ID=
STORAGE_ENDPOINT=http://127.0.0.1:9000
R2_ACCESS_KEY_ID=lab6-dev-access
R2_SECRET_ACCESS_KEY=lab6-dev-secret-change-me
R2_BUCKET=lab6-media
CDN_BASE_URL=http://127.0.0.1:9000/lab6-media
```

The client accepts plain `http` storage URLs only on loopback hosts (`localhost`, `127.0.0.1`,
`[::1]`). Every other host must use HTTPS. The MinIO images were not used because they are
no longer published on Docker Hub.

### Cloudflare R2 bucket CORS

The browser PUTs directly to R2, so the bucket needs a CORS rule for the client origin:

```json
[
  {
    "AllowedOrigins": ["http://localhost:5173", "http://127.0.0.1:5173"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

## Running

```powershell
docker compose up -d                 # MongoDB :27017, RustFS S3 API :9000, console :9001
cd server; npm run dev               # http://127.0.0.1:4000  (GET /api/health)
cd client; npm run dev               # http://localhost:5173, proxies /api to the server
```

Sign in with an existing Firebase email/password user. Then choose an image, write a caption
and press **Upload**.

## API contract

All error responses are JSON: `{ "error": string, "issues"?: object }`.

### `GET /api/health`
`200 { "status": "ok" }`

### `POST /api/v2/media/sign`  (requires `Authorization: Bearer <Firebase ID token>`)

Request body, as a strict object:

```json
{ "mimeType": "image/jpeg" | "image/png" | "image/webp", "size": 1..5242880 }
```

| Status | Meaning |
|---|---|
| 200 | `{ "uploadUrl": string, "publicUrl": string }`. `uploadUrl` is a presigned PUT valid for 120 s |
| 400 | Invalid JSON, unsupported MIME type, size out of range or unknown fields |
| 401 | Missing, malformed, invalid or expired token |

### `POST /api/v2/posts`  (requires `Authorization: Bearer <Firebase ID token>`)

Request body, as a strict object: `{ "caption": string (1–500 after trimming), "mediaUrl": string }`

| Status | Meaning |
|---|---|
| 201 | `{ _id, authorUid, username, caption, mediaUrl, createdAt }`. The author comes from the token |
| 400 | Invalid body, a `mediaUrl` not issued to this user, or the object is missing or invalid in storage |
| 401 | Missing or invalid token |
| 409 | The upload has already been used by another post |

### `GET /api/v2/posts`
`200` with the 20 newest posts (sorted by `createdAt` descending), in the same shape as above.

## Quality checks

| Command | Folder | What it checks |
|---|---|---|
| `npm run typecheck` | client, server | `tsc --noEmit` in strict mode (client app and node configs) |
| `npm run lint` | client, server | ESLint 9 + typescript-eslint (`no-explicit-any` is an error) |
| `npm test` | client, server | Vitest |
| `npm run test:e2e` | client | Playwright in installed Chrome |
| `npm run build` | client, server | Typecheck + Vite build / `tsc` emit |

### Results (2026-12-14, Windows 11, Node 24.14.0)

| Check | Result |
|---|---|
| Client typecheck, lint, build | pass |
| Client Vitest | 6 files, 35 tests passed |
| Client Playwright | 7 tests passed |
| Server typecheck, lint, build | pass |
| Server Vitest | 6 files, 52 tests passed |
| `npm audit` (client, server) | 0 vulnerabilities |
| Built client bundle scanned for `R2_`, `SECRET`, `r2.cloudflarestorage`, `MONGODB` | no matches |

### What is mocked and what is real

| Test suite | Real | Mocked |
|---|---|---|
| `server/tests/posts.test.ts` | Express routes, Zod, Mongoose and a **real `mongod`** (mongodb-memory-server), including raw-document inspection and a check for GridFS collections | Firebase token verifier, R2 storage (in-memory object map) |
| `server/tests/media.test.ts`, `auth.test.ts` | Express routes and middleware | Token verifier, storage |
| `server/tests/r2.test.ts` | Real AWS SDK presigning with fake credentials (local HMAC, no network) | No request is sent to Cloudflare |
| `server/tests/auth.test.ts` (verifier) | Real Firebase Admin rejecting a malformed token | — |
| `client/tests/*` | Components, schemas, services | `firebase/*`, `fetch`, `XMLHttpRequest` |
| `client/tests/e2e/upload.mocked.spec.ts` | Real app in Chrome: Firebase SDK sign-in flow, real XHR PUT, keyboard use, console-error check | Firebase REST endpoints, `/api/v2/*` and the R2 PUT are answered by `page.route` with placeholder Firebase config |

### Live integration status

Verified against the local Docker services:

- **Storage.** A URL presigned by the AWS SDK (region `auto`, path style) was accepted by
  RustFS: the CORS preflight returned 200, the PUT with the signed `Content-Type` returned 200,
  and the uploaded object was publicly readable. A PUT with a different `Content-Type` returned
  **403**, which shows that the signature binds the content type.
- **API.** The API started against MongoDB and RustFS. `/api/health` returned 200 and
  `GET /api/v2/posts` returned `[]`. Both protected routes returned 401 for a missing and for a
  forged token.

Still not verified:

- **Cloudflare R2.** No R2 account or credentials exist in this environment. Switching to R2
  only needs the R2 values in `server/.env` (no `STORAGE_ENDPOINT`) and the bucket CORS rule.

The Firebase web configuration was reused from Exercise 0.1. The full browser flow (real
Firebase sign-in → sign → PUT → post) is done manually with a real account and is not part of
the automated suites.

**Live smoke test** (when credentials are available):

1. Fill in `server/.env`.
2. Configure the bucket CORS rule.
3. Start MongoDB, the server and the client.
4. Upload a PNG.
5. Confirm the object exists in the R2 dashboard and opens at `publicUrl`.
6. Confirm the `posts` document contains only metadata.

## Deviations from the lecture snippets

- **Mongoose 9.13 instead of 8.** The `mongodb` driver bundled with Mongoose 8 has critical
  advisories that are fixed only in Mongoose ≥ 9.11.5. The API used here is unchanged.
- **Firebase JS SDK 13 instead of 12.** Firebase 12 pulls a vulnerable `@grpc/grpc-js`.
- **XHR for the storage PUT.** Unlike `fetch`, XHR reports upload progress, which the
  progress bar needs.
- **The sign endpoint uses `safeParse` and returns 400.** The slide's `parse` would throw, and
  that error would become a 500.

### Environment workarounds (Windows Smart App Control)

- `overrides.rollup = 4.70.2` in both packages: the native binary of newer rollup releases
  is blocked on this machine.
- `config.mongodbMemoryServer.version = 8.2.6` in `server/package.json`: the newly downloaded
  `mongod` 8.3.16 binary is blocked, and the cached 8.2.6 binary runs.
