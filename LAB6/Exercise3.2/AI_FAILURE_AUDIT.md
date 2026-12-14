# AI Failure Audit — Lab 6, Exercise 3.2
## 2026-12-14 — T02 — Test helper passed `Uint8Array<ArrayBufferLike>` to `Blob`

Entry recorded by the coding agent (Claude Code) with the student's permission.

- **Original prompt/context:** Implement T02 (Challenge A, bounded media uploads) from `TASK_DECOMPOSITION.md`, including Vitest tests that upload synthetic image bytes through native `FormData`/`Blob`.
- **Exact faulty output and observed error:** The generated test helper was declared as `function upload(bytes: Uint8Array, type: string, ...)` and called `new Blob([bytes], { type })`. `npm run typecheck` failed with `TS2322: Type 'Uint8Array<ArrayBufferLike>' is not assignable to type 'BlobPart'` (`SharedArrayBuffer` is not assignable to `ArrayBuffer`). Vitest still passed because it strips types, so only the strict typecheck exposed the defect.
- **Architectural root cause:** The agent relied on the pre-TypeScript 5.7 mental model where `Uint8Array` is non-generic. In current lib typings a bare `Uint8Array` means `Uint8Array<ArrayBufferLike>`, which may be backed by a `SharedArrayBuffer`, while DOM `BlobPart` requires an `ArrayBuffer`-backed view.
- **Manual correction and why it works:** Narrowed the parameter to `Uint8Array<ArrayBuffer>`. All fixtures (`Uint8Array.from`, `new Uint8Array(n)`, `TextEncoder.encode`) already produce `ArrayBuffer`-backed views, so the type now states the real contract without a cast.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm run lint` passed; `npm run test -- tests/challenge-a` passed (9/9 tests).
- **Remediation commit reference:** `feat(lab6-ex32): validate bounded media uploads` (hash recorded in the T08 documentation update).

## 2026-12-14 — T03 — Two planted defects masked each other in the race reproduction

Entry recorded by the coding agent (Claude Code) with the student's permission. The planted Challenge B defect itself is a deliberate fixture; the failure recorded here is the agent's incorrect reproduction of it.

- **Original prompt/context:** Implement T03 (Challenge B): reproduce a Pusher/optimistic update race with a local event fixture, then fix it with a functional React state update that dedupes by `_id`.
- **Exact faulty output and observed error:** The first unsafe hook subscribed with `channel.subscribe((reel) => setReels([reel, ...reels]))` and `[channel]` dependencies, and the generated test asserted that `addOptimistic(a)` followed by the event `a` renders `['a', 'a']`. `npm run test -- tests/challenge-b` failed: the actual value was `['a']`.
- **Architectural root cause:** The agent combined the stale-closure defect and the missing-deduplication defect in the same handler. The stale closure always rebuilt the list from the first render's empty array, which discarded the optimistic copy and hid the duplicate the test was meant to demonstrate. The agent predicted the fixture's behaviour instead of tracing React's state updates.
- **Manual correction and why it works:** Separated the defects so each one is observable: the event handler now uses a functional update without deduplication (shows the duplicate card), while `addOptimistic` reads render-time `reels` (two batched optimistic posts lose one). The fixed `useReels` routes both paths through `setReels((prev) => mergeReel(prev, reel))`, and a matching batched-optimistic test was added for it.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm run lint` passed; `npm run test -- tests/challenge-b` passed (9/9 tests).
- **Remediation commit reference:** `fix(lab6-ex32): prevent duplicate optimistic event updates` (hash recorded in the T08 documentation update).
