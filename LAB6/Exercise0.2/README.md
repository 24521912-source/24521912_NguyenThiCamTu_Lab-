# Lab 6 — Exercise 0.2: Native FormData, Stable Keys & Delta Feed Sync

A small React 19 social feed. It demonstrates:

- post submission with native browser `FormData`
- stable `key={post._id}` rendering with semantic, accessible buttons
- Pusher delta synchronization that merges validated events into state instead of refetching the feed

## Stack

React 19 (`createRoot` + `StrictMode`), TypeScript strict mode, Vite 7, Zod 4, pusher-js 8, Vitest 4 with Testing Library, Playwright.

## Setup

```powershell
npm ci
npm run dev        # http://localhost:5173
```

Requirements: Node.js 24 and npm 11 (the versions used for verification). Playwright uses the locally installed Google Chrome (`channel: 'chrome'`).

`package.json` pins `rollup` to `4.70.2` via `overrides`. On the development machine, Windows Application Control blocked the native binary of rollup 4.71.0 (`ERR_DLOPEN_FAILED`).

## Configuration

Copy `.env.example` to `.env.local`. Only public client values belong here, because every `VITE_*` variable ends up in the browser bundle.

| Variable | Purpose |
| --- | --- |
| `VITE_PUSHER_KEY` | Public Pusher app key |
| `VITE_PUSHER_CLUSTER` | Pusher cluster, e.g. `ap1` |

| Configuration | Behaviour |
| --- | --- |
| Both set | Real Pusher connection to channel `posts`, event `inserted`. |
| Both empty | **Mock mode.** A yellow "Mock mode" panel states that a local mock transport is used. |
| Only one set | Live updates are disabled and an error alert names the missing variable. There is no silent fallback. |

Never put the Pusher app secret, service accounts or tokens in this project.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with the local mock API |
| `npm run typecheck` | Strict `tsc` for the app and the Node (config, mock API, e2e) projects |
| `npm run lint` | ESLint (typescript-eslint, react-hooks) |
| `npm test` | Vitest unit and integration tests |
| `npm run test:e2e` | Playwright browser tests (starts the dev server on port 4175) |
| `npm run build` | Typecheck, then production build |

## Contracts

### Post (`src/features/feed/post.schema.ts`)

```ts
{ _id: string; authorUid: string; username: string; caption: string; mediaUrl: string /* absolute URL */; createdAt: string /* ISO 8601, UTC */ }
```

Every untrusted source is parsed with `PostSchema` before it touches state:

- **Initial load:** invalid items are dropped; a non-array body is an error.
- **Submit response:** an invalid body is reported as an error.
- **Pusher event:** an invalid event is ignored.

### Feed

`GET /api/posts` returns `Post[]`, newest first.

### Upload (`src/features/upload/upload.schema.ts`)

`POST /api/posts` takes `multipart/form-data` with two fields:

- `caption`: text, trimmed, 1–280 characters
- `media`: PNG, JPEG, GIF or WebP, at most 5 MB

It responds `201` with the created `Post`, or `4xx` with `{ "message": string }`.

The client builds the payload with `new FormData(form)` and sends it with `fetch` **without** a `Content-Type` header, so the browser sets `multipart/form-data; boundary=…` itself. There is no `form-data` package. The same Zod schema validates the fields in the browser and in the mock API.

### Realtime

Channel `posts`, event `inserted`, payload: one `Post`.

## How the feed stays consistent

`useSocialFeed` (`src/features/feed/useSocialFeed.ts`) owns the feed state. All writes go through two pure functions in `feedState.ts`:

- **`prependPost`** runs for each event and each submit response, inside the functional updater `setPosts((prev) => …)`. It is insert-only: a known `_id` is ignored and the original entry is kept. Because the updater always reads the latest state, there is no stale closure, and a burst of events loses nothing.
- **`mergeInitialPosts`** keeps posts that were already accepted ahead of the initial response. A slow `GET /api/posts` therefore cannot wipe out deltas or a just-submitted post.
- **No refetch on events.** An event never triggers a refetch of `/api/posts`.
- **Lifecycle.** The realtime effect depends only on the stable connection factory, so typing or feed changes do not resubscribe. Each run owns its Pusher instance. Cleanup calls `channel.unbind_all()`, `pusher.unsubscribe('posts')` and `pusher.disconnect()`. Under StrictMode (setup → cleanup → setup), exactly one connection and one listener remain.

Posts render with `key={post._id}`. Per-post UI state, such as the Like toggle (a native `<button type="button" aria-pressed>`), therefore stays with the right post when new posts are prepended.

## Lecture requirements (Lab 6, PDF page 8)

| Requirement | Where |
| --- | --- |
| Native browser `FormData`, no `form-data`, no manual multipart `Content-Type` | `PostComposer.tsx`, `postsApi.ts#createPost` |
| Correctly declared payload (the legacy `postDat` typo) | `PostComposer.tsx` declares and uses one `payload` variable |
| `key={post._id}`, no index or random keys | `FeedList.tsx` |
| No debug `console.log` in JSX; semantic buttons instead of clickable divs | `PostCard.tsx`, `FeedList.tsx`, `RealtimePanel.tsx` |
| Merge Pusher deltas, deduplicate by `_id`, no full refetch | `useSocialFeed.ts`, `feedState.ts` |
| Cleanup with `unbind_all`, `unsubscribe`, `disconnect` | `useSocialFeed.ts` |

This repository had no legacy implementation for Exercise 0.2. The project was built directly with the corrected behaviour; no legacy bug history was invented.

## Mock boundary and limitations

- **Local mock API.** `mock-api/mockPostsApi.ts` is a Vite dev/preview middleware, not a real backend. Posts and uploaded images live in memory and reset when the server restarts. A production `vite build` contains no API.
- **Local mock transport.** `createMockRealtimeHub` in `src/services/realtime.ts` is an in-memory stand-in for Pusher. It is used in mock mode and in automated tests. The buttons in the Mock mode panel simulate an `inserted` event, resend the last event (deduplication demo) and send a malformed event (validation demo).
- **Live Pusher not verified.** No Pusher credentials were available, so no live smoke test was run. All realtime tests use the mock transport and are not proof of a live connection.

  To run a live check:
  1. Set both variables in `.env.local` and run `npm run dev`. The panel should read "Live updates: Pusher channel "posts", event "inserted"".
  2. In the Pusher dashboard Debug Console, send event `inserted` on channel `posts` with a valid `Post` JSON (absolute `mediaUrl`, ISO `createdAt`).
- **No backend broadcast.** In live mode nothing triggers Pusher after an upload, because there is no backend holding the app secret.
- **Accessibility.** Labels, keyboard operation, focus visibility and ARIA states were checked with automated tests only. This is not a full WCAG audit.

## Tests

- **Vitest, 66 tests:**
  - schema validation
  - feed merge functions
  - `fetchPosts` and `createPost` (FormData body, no `Content-Type`, HTTP, network and invalid-response errors)
  - composer validation and duplicate-submit guard
  - realtime deltas (duplicates, malformed events, a 50-event burst, initial-load and submit races, no refetch)
  - StrictMode subscription balance and cleanup calls
  - App integration
- **Playwright, 5 tests in Chrome:**
  - feed rendering without console errors
  - keyboard Like toggle
  - real multipart upload with a boundary through the mock API
  - mock realtime events (prepend once, malformed events ignored, no refetch)
  - client-side validation (no request sent)
  - upload failure handling

`tests/setup.ts` contains a test-only `FormData` shim. jsdom cannot see files selected with user-event, and the shim makes its `FormData(form)` read `input.files` the way a browser does. See `AI_FAILURE_AUDIT.md`.
