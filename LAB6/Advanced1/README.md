# Steady Feed

Lab 6, Advanced A1: optimistic UI, idempotency and offline queue.

A signed-in user keeps a personal feed of short text posts, shared between their tabs and devices. A post appears at once, is stored only once, and survives double clicks, timeouts, repeated realtime events, page reloads and lost connections.

**Stack:** React 19, Vite, Firebase Auth, Pusher JS and IndexedDB in the browser; Express 5, Mongoose 8, Firebase Admin and Pusher on the server; Zod contracts shared by both. TypeScript is strict everywhere.

## Setup

Requirements: Node.js 24, MongoDB, and a Firebase project with email/password sign-in. Pusher Channels is optional.

```bash
npm install
cp .env.example .env   # then fill in your own values
npm run dev            # http://localhost:5300, API on http://127.0.0.1:4300
```

- `FIREBASE_PROJECT_ID` and `VITE_FIREBASE_PROJECT_ID` must name the same project. No service-account key is needed.
- With the `PUSHER_*` values empty, the app works without live updates and loads new posts on start and on reconnect.
- Every `VITE_*` value is public. Secrets belong only in the server variables.

To run without a Firebase project, start the Auth Emulator and use a project ID that begins with `demo-`:

```bash
npx firebase-tools@16.0.1 emulators:start --only auth --project demo-advanced1 --config e2e/fixtures/firebase.json
```

```ini
FIREBASE_PROJECT_ID=demo-advanced1
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9399
VITE_FIREBASE_PROJECT_ID=demo-advanced1
VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9399
```

The other `VITE_FIREBASE_*` values can then be any text.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | API and client with reload |
| `npm run build`, `npm start` | Compile both parts, then serve them from one port |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run test` | Unit and component tests |
| `npm run test:integration` | API and persistence tests against a real temporary `mongod` |
| `npm run test:e2e` | Browser tests; starts its own API, `mongod` and Auth Emulator |

The first integration run downloads MongoDB. The first browser run downloads `firebase-tools` and needs `npx playwright install chromium`.

## API

All routes except the health check need `Authorization: Bearer <Firebase ID token>`.

| Route | Result |
| --- | --- |
| `GET /api/posts` | The user's 50 newest posts |
| `POST /api/posts` with `{ clientRequestId, content }` | `201` new post, `200` same request again, `409` ID reused with other content, `400` invalid |
| `POST /api/realtime/auth` | Signature for the user's own private channel, otherwise `403` |
| `GET /api/health` | `200` |

Errors have the form `{ "error": { "code", "message" } }`. A `401` distinguishes `missing_token`, `invalid_token` and `expired_token`.

## How it works

### One submission, from click to confirmation

1. The composer takes the text out of the field immediately, so the second half of a double click finds nothing to send.
2. `usePosts` creates one operation with one `crypto.randomUUID()`. This ID and the content never change again.
3. `useOptimistic` shows the card while the operation is written to IndexedDB. If that write fails, React removes the card, the text returns to the field and nothing is sent.
4. The replay engine sends the queue. The card says "Pending Sync" until the canonical record is known.
5. The record confirms the card, and the operation leaves the queue.

| State | Meaning | Next step |
| --- | --- | --- |
| `pending` | Stored on the device, waiting or being sent | Sent automatically |
| `retryable` | Outcome unknown or temporary failure (timeout, network, 5xx, 401) | Replayed with the same ID |
| `failed` | Refused for good (400, 409) | Shown with the reason, never replayed, can be dismissed |
| `confirmed` | The server record is known | None |

The optimistic action ends when the local write ends, not when the server answers. React keeps all overlays until every running action has finished, so waiting for the network would let one slow request hold back the rollback of another card.

### Reconciliation

REST responses, realtime events and snapshots all pass through [`reconcile`](src/client/state/reconcile.ts). It matches records by server ID and by request ID, and replaces a known record only with a higher `revision`. The arrival order therefore does not matter, and repeated events change nothing.

The lecture suggests discarding events whose `clientRequestId` is still pending. This project uses such an event instead: it already contains the stored record, so it confirms the card even if the response is lost.

### Idempotency in MongoDB

A unique index on `ownerUid + clientRequestId` is the only duplicate guarantee. The service inserts first and handles the duplicate-key error by returning the original record, or `409` if the content differs. A lookup before the insert would let two concurrent requests both find nothing. The server accepts requests only after the index exists.

The owner is part of the key and always comes from the verified token. Two users can use the same request ID without seeing each other's post.

Only the request that inserted the post publishes `post.inserted`. A failed publish is logged and does not affect the stored post.

### Offline queue

- Each record holds the request ID, owner, content, creation time, state, attempt count and last error. The schema rejects any other field, so a token cannot be stored by accident.
- A flush starts on load, after a submission, on the browser's `online` event, after a token refresh and on "Retry now". Only one flush runs at a time in a tab.
- After a temporary failure the engine retries up to 6 times, with delays growing from 1 to 30 seconds plus jitter. Then it stops and keeps the posts.
- A `401` pauses the queue until Firebase issues a new token.
- The owner is part of the storage key, and each request uses the token of the session that queued it. Another user on the same browser neither sees nor sends the posts.

### Several tabs

Tabs share one queue but do not coordinate. Two tabs can send the same post at the same moment; MongoDB keeps one record, and the later request gets `200` with the same post. A tab whose post was sent by another tab confirms it through an event or its next snapshot.

## Verification

Results from 24 December 2026 on Windows 11, Node.js 24.14.0.

| Check | Result |
| --- | --- |
| Typecheck, lint, build | Pass |
| `npm run test` | 91 of 91 |
| `npm run test:integration` | 26 of 26, against MongoDB 8.2.6 |
| `npm run test:e2e` | 14 of 14 in Chromium |

What was real and what was replaced:

| Part | In the tests |
| --- | --- |
| MongoDB, Express, IndexedDB in the browser tests | Real |
| Firebase | Real SDKs against the local Auth Emulator |
| Pusher | Real `pusher-js` client and real channel signatures. The service is a local fixture that sends events when a test asks for them |

One integration test removes the unique index and repeats the load. It then finds duplicates, which shows that the index provides the guarantee.

## Limitations

- **Not verified:** delivery through the real Pusher service with several clients, because no Pusher application was available. Tokens from a live Firebase project were not tested either.
- Network delivery is not exactly-once. A request can arrive several times; its effect on the database happens at most once.
- If the API stops between storing a post and publishing it, the event is lost, and a replay does not publish it again. Other clients receive the post with their next snapshot.
- There is no service worker. An open page keeps working offline, but loading the page needs a connection.
- Queued posts stay unencrypted in the browser after sign-out so that they can be sent later. The browser may delete them if the user clears site data.
- A failed post that is dismissed in one tab stays visible in other open tabs until they reload.
- Posts are text only. Media uploads, editing and deletion are outside the scope. The client already handles `post.changed` events, but the server never sends them.
- `npm audit` reports two advisories for the MongoDB driver used by Mongoose 8. They concern SRV and OIDC connections. The fix requires Mongoose 9, while the assignment requires version 8, so use a plain `mongodb://` address.
