# Lab 5 Exercise 2.2: MongoDB Change Streams & Token-Verified API

Backend-only messaging service: Express 5, Mongoose 8, Firebase Admin and Pusher.

## Flow

1. Client sends `POST /api/messages` with `Authorization: Bearer <Firebase ID token>` and `{ "roomId": "general", "text": "Hello" }`.
2. `requireAuth` verifies the token with `verifyIdToken`. Missing, malformed or invalid tokens get 401.
3. The route saves the message with `senderUid`, `senderName` and `role: "member"` taken from the server, never from the body, and returns 201.
4. The single insert-only Change Stream receives `change.fullDocument`.
5. The watcher triggers Pusher `chat-message` on `room-${roomId}` with `{ _id, text, senderName, createdAt }`.

The route never broadcasts, so each insert is sent exactly once in normal single-process operation.

## Setup

```powershell
docker compose up -d --wait
Copy-Item .env.example .env   # then fill in Pusher and Firebase values
npm install
npm test
npm start
```

MongoDB runs as a single-node replica set `rs0` on `127.0.0.1:27019`. Change Streams do not work on a standalone `mongod`.

## API

| Request | Result |
|---|---|
| `GET /health` | 200 `{ "status": "ok" }` |
| `POST /api/messages` valid | 201 with `_id`, `roomId`, `text`, `senderName`, `role`, `createdAt` |
| Invalid body or JSON | 400 |
| Missing or invalid token | 401 |
| Body over 16 KB | 413 |
| Unexpected failure | 500 `{ "error": "Internal server error." }` |

Validation: `roomId` is 1-64 letters, digits, `_` or `-`; `text` is 1-2000 characters after trimming.

## Tests

- `npm test`: unit and HTTP tests with mocked Firebase and Pusher.
- Real change stream test:

```powershell
$env:MONGODB_TEST_URI='mongodb://127.0.0.1:27019/ex22_chat_test?replicaSet=rs0'; npm test
```

The integration test only accepts a database name ending in `_test` and uses fictional messages.

## Limitations

- Rooms are public: authentication is not room authorization.
- Token revocation checking is not enabled.
- One watcher per process; no multi-instance coordination, outbox or guaranteed replay.
- If Pusher fails, the message stays saved and the failure is logged; there is no retry.
- Verified for real: Pusher delivery to `room-demo-a` and `room-demo-b` (one event each, string `_id`), server startup, and Firebase Admin rejecting missing, garbage and forged tokens. Still pending: acceptance of a real signed-in user's ID token, and a manual Ctrl+C shutdown check.
