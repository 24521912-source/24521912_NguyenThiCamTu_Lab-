# Verification record

Results are listed only for checks that were run. Dates are in UTC.

## Public deployment

- URL: <https://man-dan-fc-streak-tracker.vercel.app>
- Host: Vercel, hobby plan, production deployment of commit `9b365f3`, 2026-12-24
- Data source: **demo mode**. The page says that it shows local sample data without a live connection.

| Check on the public URL | Result |
| --- | --- |
| Loads without signing in | HTTP 200 |
| Page refresh | Same figures: streak 4, 9th of 10 |
| Three sample updates, keyboard only | Streak 5, 0, 0 and rank 10, 9, 7 |
| Horizontal overflow at 320, 768 and 1280 px | None |
| Browser console errors | None |

## Lighthouse 13.9.1

Default mobile settings, headless Chrome, against the public URL.

| Run | Accessibility | Performance | LCP | CLS | Total blocking time |
| --- | --- | --- | --- | --- | --- |
| 2026-12-24 11:54:30 | 100 | 98 | 1.5 s | 0.003 | 90 ms |
| 2026-12-24 11:54:48 | 100 | 95 | 0.9 s | 0.003 | 250 ms |

A third run stopped because the browser closed, so it has no score. These are lab measurements from one machine, not production percentiles. A score of 100 does not prove full WCAG 2.2 AA conformance.

## Continuous integration

[GitHub Actions run 51579550819](https://github.com/24521912-source/24521912_NguyenThiCamTu_Lab-/actions/runs/51579550819) on commit `9b365f3` passed: `npm ci`, typecheck, ESLint, Vitest (95 tests), production build and Playwright (10 tests). Branch protection is not configured.

## Realtime updates (local Firestore emulator)

- `npm run test:emulator`: 7 tests passed. Two independent clients receive one update, clients cannot write, the owner tool can, and an older version never replaces a newer one.
- Two separate browser contexts followed a loss, a correction and a win. One went offline, reported it, and caught up after reconnecting.
- A burst of 100 steps (200 writes) left 105 unique stories, no duplicates and an unchanged streak.

## Monitoring (captured locally)

A production build was given a fake DSN and its requests were read before they left the browser. It sent one uncaught error, one error-boundary event, and one value each for LCP, INP and CLS. The payload contained no user data and no URL query.

## Outstanding

| Requirement | Blocker |
| --- | --- |
| Live updates between two clients on the public URL | The Cloud Firestore API is not enabled in the Firebase project. The service account may not enable it, so the project owner has to. |
| Denied client writes on the live project | Same as above. The rules are tested only on the emulator. |
| Errors and Core Web Vitals in a real Sentry project | No Sentry DSN has been provided. |
