# AI Failure Audit
## 2026-12-14 — T01/T02 — Base tsconfig `rootDir` breaks typechecking of tests

- **Original prompt/context:** Agent asked to set up a strict TypeScript ESM baseline (T01) with
  separate typecheck (`tsc --noEmit`, covering `src` and `tests`) and build (`tsc -p
  tsconfig.build.json`, emitting only `src`) scripts.
- **Exact faulty output and observed error:** The AI-generated base `tsconfig.json` contained
  `"outDir": "dist", "rootDir": "src"` together with `"include": ["src", "tests"]`. The first
  `npm run typecheck` after adding tests failed with
  `error TS6059: File '.../tests/fsGuard.test.ts' is not under 'rootDir' '.../src'`.
  T01 verification had not caught it because no TypeScript files existed yet.
- **Architectural root cause:** Emit-only options (`rootDir`, `outDir`) were placed in the shared
  base config instead of the build-only config, so the typecheck program (which must also include
  tests) inherited a root directory that excluded half of its inputs.
- **Manual correction and why it works:** `rootDir` and `outDir` were moved to
  `tsconfig.build.json`, which includes only `src`. The base config now only defines strictness
  and module settings shared by typechecking, tests and build.
- **Verification commands and actual results:** `npm run typecheck` (0 errors), `npm run build`
  (emits `dist/fsGuard.js`), `npx vitest run` (14/14 passed), `npm run lint` (0 problems).
- **Actual remediation commit reference:** `11c0d27`
