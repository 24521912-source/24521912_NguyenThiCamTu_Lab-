# AI Failure Audit — Lab 6, Exercise 1.1

## 2026-12-14 — T04/T08 — Vulnerable Firebase and Mongoose versions selected

### 1. Prompt issued

The AI coding agent was asked to follow the exercise task plan: protect the endpoints with
Firebase Authentication (T04) and persist post metadata with "Mongoose 8" as shown in the
Lab 6 Sprint 2 code contract (T08).

### 2. Faulty AI output

The agent installed `firebase@^12.19.0` (copied from Exercise 0.1) and `mongoose@^8.24.13`
(matching the slide). `npm audit` immediately reported:

- client: 4 high severity vulnerabilities through `@grpc/grpc-js <= 1.13.5`
  (GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4), pulled in by `@firebase/firestore`.
- server: 2 critical severity vulnerabilities in the `mongodb` driver bundled with
  Mongoose 8 (GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm, GHSA-c5cf-gf4q-92vj).

### 3. Architectural root cause

The agent reused a previously working version and the version named in the lecture slide
without checking current security advisories. "Mongoose 8" in the slide describes the
modern async API, not a requirement to stay on a driver line that no longer receives the
security fix; the fixed driver is only shipped with Mongoose >= 9.11.5.

### 4. Verified manual correction

The agent upgraded to `firebase@^13.5.0` and `mongoose@^9.13.4` before either task was
committed. The APIs used here (modular `firebase/auth`; `Schema`, `model`, `create`,
`find().sort().limit().lean()`) are unchanged. Verification: `npm audit` reports
0 vulnerabilities in both `client/` and `server/`; typecheck, lint, Vitest (client 33,
server 50 tests, including MongoDB integration tests) and Playwright (7 tests) pass.

- Remediation commits: 654834e (Firebase upgrade), 5d8269d (Mongoose upgrade)

## 2026-12-14 — Post-T10 — Generic Zod helper crashed the TypeScript compiler

### 1. Prompt issued

The user asked the AI coding agent to make the upload work locally without a Cloudflare
account. The agent decided to make the storage endpoint configurable
(`STORAGE_ENDPOINT`), so that `R2_ACCOUNT_ID` could stay blank in `server/.env`.

### 2. Faulty AI output

```ts
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
```

With this helper used inside the environment schema, `npm run typecheck` (`tsc --noEmit`)
aborted with `FATAL ERROR: ... JavaScript heap out of memory` (exit code 134) instead of
reporting a result.

### 3. Architectural root cause

The helper was generic over the whole `z.ZodType` hierarchy. Zod 4's preprocess and optional
types are deeply conditional. Inferring the output type of a refined and transformed object
built from such generic wrappers sent the compiler into an unbounded type instantiation. The
agent assumed that a small generic wrapper is free at the type level. That assumption does not
hold for Zod 4 schema types.

### 4. Verified manual correction

The agent replaced the generic helper with a plain value function and concrete schemas:
`z.preprocess(blankAsUndefined, nonEmpty.optional())` and
`z.preprocess(blankAsUndefined, httpUrl.optional())`. Verification: `npm run typecheck` and
`npm run lint` pass, and server Vitest passes 52 tests, including new tests for the endpoint
override and for the "R2_ACCOUNT_ID or STORAGE_ENDPOINT" requirement.

- Remediation commit: 8e0a44c
