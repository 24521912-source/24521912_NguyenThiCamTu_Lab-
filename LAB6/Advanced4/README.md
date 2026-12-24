# Media and stream workbench

Lab 6, Bonus Homework 4 (Hardening). A small application that shows:

- uploads checked by their actual bytes, not by name or declared type
- strict security headers and an exact CORS allowlist
- a token stream that updates the page at most once per frame and can be cancelled
- an interface built for WCAG 2.2 AA

The streamed text is synthetic. No AI model is involved.

## Setup

Requires Node.js 24.14 or later.

```
npm ci
cp .env.example .env
```

Replace each `<token>` in `.env` with a different value from this command:

```
node -p "crypto.randomBytes(32).toString('base64url')"
```

The server refuses to start with missing, short or repeated tokens.

## Run

```
npm run build
npm start
```

Open http://127.0.0.1:4640 and sign in with one of your tokens. Use the address exactly as written: `localhost` is a different origin, and the API refuses uploads from it.

For development, run `npm run dev:server` and `npm run dev:web` in two terminals and open http://127.0.0.1:5640. The Vite page calls the API at port 4640 from another origin, which `CORS_ORIGINS` must list.

| Variable | Purpose |
| --- | --- |
| `HOST`, `PORT` | Address the server listens on |
| `PUBLIC_ORIGIN` | Origin that the browser uses for this server |
| `CORS_ORIGINS` | Other exact origins that may call the API |
| `API_USERS` | `name:role:token` entries; the roles are `editor` and `viewer` |
| `HSTS_MODE` | `off`, `basic` or `preload`; the last two need an https `PUBLIC_ORIGIN` |
| `MEDIA_DIR` | Folder for uploaded images |

## API

Every route needs `Authorization: Bearer <token>`. Errors have the form `{ "error": "message" }`.

| Route | Who | Result |
| --- | --- | --- |
| `GET /api/me` | Any user | Name and role |
| `POST /api/media` | Editor | Stores one JPEG or PNG up to 2 MiB, private to its owner |
| `GET /api/media/:id` | Owner, or any user once published | The image; otherwise 404 |
| `POST /api/media/:id/publish` | Owner | Makes the image readable by all users |
| `GET /api/stream` | Any user | Newline-delimited JSON; parameters `tokens`, `rate`, `seed`, `failAt` |

## Structure

- `server/`: Express 5 API. Node runs the TypeScript files directly.
- `server/media/`: signature check, upload route, storage and access rules.
- `web/src/stream/`: stream client and the batcher that uses `requestAnimationFrame`.
- `web/src/`: React 19 interface. Express serves its production build.
- `tests/`: Vitest. `e2e/`: Playwright, axe and the performance measurement.

## Checks

| Command | Purpose |
| --- | --- |
| `npm run lint`, `npm run typecheck` | ESLint and strict TypeScript |
| `npm test` | Server, batcher and stream client |
| `npm run build` | Production build |
| `npm run test:e2e` | Real browser against the production build |
| `npm run test:perf` | Baseline and batched streaming |
| `npm run check:headers -- <https-url>` | Headers of a real HTTPS deployment |

The browser commands need `npm run build` first, and `npx playwright install chromium` once.

## What is not verified

- There is no HTTPS deployment, so HSTS was only checked as a header value in local tests.
- Batching did not improve INP in the measured scenario. See [docs/PERFORMANCE.md](docs/PERFORMANCE.md).
- axe and the keyboard tests find many problems but do not prove WCAG or EAA conformance. No screen reader was used.
- Browser tests ran in Chromium only.

[docs/SECURITY.md](docs/SECURITY.md) describes the trust boundaries and the remaining risks.
