# AI Failure Audit — Lab 6, Exercise 3.2
## 2026-12-14 — T02 — Test helper passed `Uint8Array<ArrayBufferLike>` to `Blob`

Entry recorded by the coding agent (Claude Code) with the student's permission.

- **Original prompt/context:** Implement T02 (Challenge A, bounded media uploads) from `TASK_DECOMPOSITION.md`, including Vitest tests that upload synthetic image bytes through native `FormData`/`Blob`.
- **Exact faulty output and observed error:** The generated test helper was declared as `function upload(bytes: Uint8Array, type: string, ...)` and called `new Blob([bytes], { type })`. `npm run typecheck` failed with `TS2322: Type 'Uint8Array<ArrayBufferLike>' is not assignable to type 'BlobPart'` (`SharedArrayBuffer` is not assignable to `ArrayBuffer`). Vitest still passed because it strips types, so only the strict typecheck exposed the defect.
- **Architectural root cause:** The agent relied on the pre-TypeScript 5.7 mental model where `Uint8Array` is non-generic. In current lib typings a bare `Uint8Array` means `Uint8Array<ArrayBufferLike>`, which may be backed by a `SharedArrayBuffer`, while DOM `BlobPart` requires an `ArrayBuffer`-backed view.
- **Manual correction and why it works:** Narrowed the parameter to `Uint8Array<ArrayBuffer>`. All fixtures (`Uint8Array.from`, `new Uint8Array(n)`, `TextEncoder.encode`) already produce `ArrayBuffer`-backed views, so the type now states the real contract without a cast.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm run lint` passed; `npm run test -- tests/challenge-a` passed (9/9 tests).
- **Remediation commit reference:** `feat(lab6-ex32): validate bounded media uploads` (hash recorded in the T08 documentation update).
