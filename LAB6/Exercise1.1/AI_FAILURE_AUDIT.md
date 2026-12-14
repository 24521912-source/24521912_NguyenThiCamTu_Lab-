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
