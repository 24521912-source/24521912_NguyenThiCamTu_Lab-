# AI Failure Audit — Lab 5, Exercise 2.2

## Incident 1: Change Stream readiness waited for an event that never arrives

- **Task and date:** T08 / T10, 2026-11-30.
- **AI suggestion or broken snippet:** The watcher waited for the stream's `init` event before reporting that it was ready:

  ```js
  readyPromise = once(stream, 'init').then(() => undefined);
  ```

- **Observed failure and local evidence:** All unit tests passed because the fake stream emitted `init` manually. The real integration test against the Docker replica set (`test/integration/realtime.integration.test.js`) hung and failed after the 90-second timeout: `✖ test\integration\realtime.integration.test.js (90387ms)`.
- **Verified root cause and classification:** AI-generated error. In the installed MongoDB driver, `ChangeStreamCursor` emits `init`, but `ChangeStream` only forwards `resumeTokenChanged`, `end` and `close` from the cursor (`CHANGE_STREAM_EVENTS` in `node_modules/mongoose/node_modules/mongodb/lib/change_stream.js`). Mongoose's `ChangeStream` wrapper only forwards `close`, `change`, `end`, `error` and `resumeTokenChanged`. The `init` event therefore never reaches application code, so `start()` never resolved.
- **Manual investigation and corrected contract/diff:** Read the driver and Mongoose change stream source to see which events are forwarded. Readiness now waits for the first `resumeTokenChanged` event, which arrives with the server's first cursor response:

  ```diff
  - readyPromise = once(stream, 'init').then(() => undefined);
  + stream.once('resumeTokenChanged', onInit);
  + stream.once('error', onStartupError);
  ```

  The stream source also changed from `Message.collection.watch(...)` to `Message.watch(...)`, matching the lecture example.
- **Tests rerun and actual results:** `npm test`: 55 tests, 50 passed, 0 failed, 5 skipped. With `MONGODB_TEST_URI` set: 10 passed, 0 failed, including one insert producing exactly one room-scoped event.
- **Architectural lesson and prevention:** A mocked stream only proves the code reacts to the events the mock emits; it cannot prove the real library emits them. Readiness and lifecycle code needs at least one real integration check against the actual driver.
- **Commit reference:** `feat(ex2.2): broadcast message insertions using change streams` (contains the fix).

## Incident 2: `events.once()` caused an unhandled rejection in watcher tests

- **Task and date:** T08, 2026-11-30.
- **AI suggestion or broken snippet:** Same snippet as Incident 1: `once(stream, 'init')`.
- **Observed failure and local evidence:** `npm test` reported `Test "reports stream errors through onFatalError" ... generated asynchronous activity after the test ended ... triggered an unhandledRejection event`, and `close releases the stream and is safe to call twice` failed because the stream still had an `error` listener after `close()`.
- **Verified root cause and classification:** AI-generated error. `events.once(emitter, name)` also attaches an `error` listener and rejects its promise when `error` is emitted. Nothing awaited that promise in the test, so the rejection was unhandled, and the extra listener was never removed on close.
- **Manual investigation and corrected contract/diff:** Replaced `events.once()` with explicit `once` listeners for the ready event and startup errors, plus a `stopWaiting()` cleanup that `close()` calls. `readyPromise.catch(() => {})` marks the rejection as handled while callers that await `start()` still receive it. Tests now cover startup failure separately from failures after startup.
- **Tests rerun and actual results:** `npm test`: 0 failed, no unhandled rejection warnings.
- **Architectural lesson and prevention:** Helpers that attach hidden listeners must be cleaned up explicitly in lifecycle code; tests should assert listener counts after shutdown.
- **Commit reference:** `feat(ex2.2): broadcast message insertions using change streams`.

## Environment issue (not an AI failure): MongoDB port already allocated

- **Task and date:** T03, 2026-11-30.
- **Observed failure:** `docker compose up` left `ex22-mongodb` in the `Created` state with `Bind for 127.0.0.1:27018 failed: port is already allocated`.
- **Root cause and classification:** Environment issue. Another local project's MongoDB container already published `127.0.0.1:27018`.
- **Fix:** The exercise replica set now uses `127.0.0.1:27019` (`compose.yaml`, `.env.example`). `db.hello()` returned `setName: 'rs0'` and `isWritablePrimary: true`.
- **Commit reference:** `feat(ex2.2): configure MongoDB replica set and connection`.
