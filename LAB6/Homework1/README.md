# #JusticeForHimassTanVuu Media Social Platform

Lab 6, Homework 1. An evidence-sharing feed: visitors read incident stories and posts, and signed-in
members publish an image with a caption. The image goes straight from the browser to Cloudinary, and
new posts appear on other open pages through Pusher.

The incident stories are invented sample content. Posts are not fact-checked, and the Like and Verify
buttons are personal marks that are never sent to the server.

## Architecture

```text
client/               React 19, Vite, Firebase Auth, Pusher JS
server/               Express 5, Mongoose 8, Firebase Admin, Cloudinary, Pusher
packages/contracts/   Zod schemas and types used by both sides
e2e/                  Playwright tests
```

Publishing a post:

1. The browser checks the file and calls `POST /api/v2/media/sign` with a Firebase ID token.
2. The API verifies the token and signs Cloudinary parameters. It chooses the asset ID, which contains
   a hash of the user's UID.
3. The browser sends the image to Cloudinary as native `FormData` with `XMLHttpRequest`, which reports
   the upload progress. The feed already shows the post, marked "Not published yet".
4. The browser calls `POST /api/v2/posts` with the caption and the asset ID.
5. The API checks that the asset ID belongs to this user, then asks Cloudinary for the stored format,
   size and URL. Only a JPEG, PNG or WebP of at most 5 MiB is accepted.
6. The API saves the post, answers with it, and publishes it on the Pusher channel `posts` as `inserted`.
7. The saved post replaces the pending one. If any step fails, the pending post is removed, the form
   keeps its values and an error is shown.

The first load, the POST response and Pusher events all go through one merge function that ignores known
`_id` values and sorts by date, so arrival order does not matter. An event never reloads the feed. The
feed is fetched again only after a subscription or reconnect, because events may have been missed.

## Setup

Requirements: Node.js 22.18 or newer, npm, and MongoDB (local or Atlas).

```powershell
npm install
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
# fill in both files, then:
npm run dev
```

Open http://localhost:5173. The API listens on http://127.0.0.1:4100, and Vite forwards `/api` to it.
To start a local MongoDB with Docker: `docker run -d -p 127.0.0.1:27017:27017 --name hw1-mongo mongo:8`

### Services

| Service | Where to find the values | Variables |
| --- | --- | --- |
| Firebase | Project settings > General > Your apps. Enable Email/Password under Authentication > Sign-in method. | `VITE_FIREBASE_*` in `client/.env`, `FIREBASE_PROJECT_ID` in `server/.env` |
| MongoDB | Atlas connection string or a local URI | `MONGODB_URI` |
| Cloudinary | Settings > API Keys | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Pusher Channels | App Keys | `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` in `server/.env`; the same key and cluster as `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` in `client/.env` |

- Firebase Admin needs only the project ID here. It verifies ID tokens with Google's public keys, so no
  service-account key is used. The client and server must use the same project.
- Cloudinary and Pusher are optional during development. Without Cloudinary, signing answers 503. Without
  Pusher, new posts appear after a reload. Setting only some variables of a service stops the server with a
  message that names the missing ones.
- `CLIENT_ORIGIN` is the only origin allowed by CORS. If the API is deployed on another origin, set
  `VITE_API_BASE_URL` to its address.
- Every `VITE_*` value is public. Secrets belong in `server/.env`, which Git ignores.

## API

| Endpoint | Authentication | Result |
| --- | --- | --- |
| `GET /api/health` | None | `{ "status": "ok" }` |
| `GET /api/v2/posts` | None | The 20 newest posts, newest first |
| `POST /api/v2/media/sign` | Firebase ID token | Body `{ mimeType, size }`. Returns the upload URL, the signed fields and their expiry. |
| `POST /api/v2/posts` | Firebase ID token | Body `{ caption, publicId }`. Returns the saved post with 201. |

Send the token as `Authorization: Bearer <ID_TOKEN>`. Errors are JSON, `{ "error": "..." }`: 400 invalid
input or media, 401 missing or invalid token, 409 image already posted, 502 Cloudinary lookup failed, 503
uploads not configured.

A post has `_id`, `authorUid`, `username`, `caption`, `mediaUrl` and `createdAt` (ISO 8601). The author comes
from the token. The username is the Firebase display name, or the part of the email before `@`.

## Checks

```powershell
npm run typecheck
npm run lint
npm run test       # Vitest
npm run test:e2e   # Playwright, uses installed Google Chrome
npm run build
```

Results on Windows 11 with Node.js 24.14, 2026-12-24: typecheck, lint and build passed, 117 of 117 Vitest
tests passed, 7 of 7 Playwright tests passed.

The first test run downloads a MongoDB binary. `.github/workflows/lab6-hw1-ci.yml` in the repository root
runs the same commands without credentials. It has not run on GitHub yet.

### What was tested against real services

| Part | In automated tests | Live |
| --- | --- | --- |
| MongoDB | Real temporary `mongod` | Local `mongod` 8.2.6 |
| Firebase sign-in | Mocked responses | A sign-in with an unknown account was rejected correctly. A successful sign-in was not tested. |
| Firebase token check | Real Admin SDK for rejected tokens, fake verifier for accepted ones | Not tested with a real valid token |
| Cloudinary | Real SDK for signing and for lookups against a local stand-in | Not tested, no account configured |
| Pusher | Real `pusher-js` against a mocked WebSocket, fake server client | Not tested, no app configured |

## Limitations

- Cloudinary cannot enforce a file size in signed parameters. A larger file can be uploaded, but it cannot
  become a post. Rejected and abandoned uploads stay in the Cloudinary account until they are deleted there.
- Cloudinary accepts a signature for one hour. This is fixed by the provider. `overwrite=false` is signed, so
  a signature cannot replace an existing image.
- If the connection drops after the API saved a post but before the answer arrives, the form reports an error
  although the post exists. Check the feed before submitting again.
- Each post creation makes one Cloudinary Admin API request, which counts toward the account's hourly limit.
- There is no moderation, deletion, pagination or rate limiting.
- `npm audit` reports two advisories for the MongoDB 6 driver that Mongoose 8 requires. They concern
  `mongodb+srv://` lookups and OIDC login and are fixed only in driver 7, which needs Mongoose 9. A third one
  is fixed by the driver override in `package.json`; `npm ls` marks that override as "invalid".
- Accessibility was checked by keyboard tests, target sizes and screenshots, not by a full WCAG audit.
