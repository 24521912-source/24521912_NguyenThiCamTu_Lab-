# Man Dan FC Streak Tracker

A dashboard that shows how many matches Man Dan FC has lost in a row, where the club stands in the league, and how fans reacted. It is Homework 3 of MSIS207 Lab 6.

**Live site:** <https://man-dan-fc-streak-tracker.vercel.app>

All data is invented: the club, its opponents, every score and every fan story. The public site currently runs in demo mode. The realtime path works against the local Firestore emulator, and the live database and Sentry project are still to be connected. See [Status](#status).

## Features

- Current losing streak, recalculated from completed matches
- League table with rank, movement since the previous table, and a "second from bottom" marker
- Fan stories grouped by completed match
- Realtime updates that survive duplicates, late events, corrections and lost connections
- Loading, empty, error, disconnected and invalid-data states
- Error, trace and Core Web Vitals reporting through Sentry when a DSN is set

## Run it

You need Node.js 24 or newer. The emulator also needs Java 25 or newer.

```powershell
npm ci
npm run dev
```

This starts demo mode, which needs no configuration. **Play next update** steps through a loss, a corrected result and a win. Add `?scenario=empty`, `loading`, `error`, `disconnected` or `invalid` to the URL to see the other states.

### Realtime updates on your machine

Run each block in its own terminal.

```powershell
npm run emulator
```

```powershell
$env:VITE_DATA_SOURCE = 'firestore'
$env:VITE_FIRESTORE_EMULATOR = '127.0.0.1:8085'
npm run dev
```

```powershell
npm run matchday -- seed
npm run matchday -- loss
npm run matchday -- correction
npm run matchday -- win
npm run matchday -- burst 50
npm run matchday -- reset
```

Open the page in two browsers to watch both change. Reload open pages after `reset`, because it lowers record versions.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit and component tests |
| `npm run build` | Production build |
| `npm run test:e2e` | Playwright against a production build. Run `npx playwright install chromium` once first. |
| `npm run test:emulator` | Realtime delivery and security rules on the Firestore emulator |

## Architecture

```mermaid
flowchart LR
  Owner[Owner tool<br/>scripts/matchday.ts] -->|Admin SDK, validated| DB[(Cloud Firestore)]
  DB -->|onSnapshot changes| Source[Tracker source]
  Demo[Demo fixtures] --> Source
  Source -->|unknown records| Merge[Zod validation<br/>and merge by version]
  Merge --> State[React state]
  State --> Domain[Pure functions<br/>streak and standings]
  Domain --> UI[Dashboard]
  UI -.errors and web vitals.-> Sentry
```

| Folder | Content |
| --- | --- |
| `src/domain` | Schemas, version rule, streak and standings calculations |
| `src/data` | Data sources, fixtures and the merge function |
| `src/hooks`, `src/components` | Subscription lifecycle and interface |
| `src/observability` | Sentry setup |
| `scripts` | Owner-only publishing tool |

### Calculation rules

- **Streak:** take the team's completed matches, newest first, and count losses until the first win or draw. There is no stored counter, so a corrected result changes the streak on its own.
- **Order:** kickoff time decides, then match ID.
- **Rank:** official ranks are used when every row has one and they run exactly from 1 to N. The sample tables have none, so they are ordered by points, goal difference, goals scored, then team ID.
- **Second from bottom:** rank N − 1 in a table of N teams, for N of at least 2.
- **Movement:** previous rank minus current rank. A positive number is an improvement. Without a usable previous table, the page says so.
- **Versions:** each record has an ID and a version, and the higher version wins. A correction must raise the version.

### Security

- `firestore.rules` lets anyone read the three dashboard collections and lets no client write.
- Only the owner tool writes. It uses a service account that stays on the owner's machine.
- Records are validated before they are published and again in the browser.
- Sentry cookies, headers, bodies, user data and URL queries are switched off, and no request carries trace headers.

### Monitoring

`browserTracingIntegration()` in Sentry SDK 11 already records LCP and INP in milliseconds and CLS without a unit. The lecture's `setMeasurement` helper is left out because it would count each value twice and label CLS as milliseconds. Good targets are LCP up to 2.5 s, INP up to 200 ms and CLS up to 0.1.

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need. Every `VITE_` value is public in the browser, so never put a secret there.

| Variable | Meaning |
| --- | --- |
| `VITE_DATA_SOURCE` | `demo` (default) or `firestore` |
| `VITE_FIRESTORE_EMULATOR` | Emulator address, or empty for a live project |
| `VITE_FIREBASE_*` | Firebase web app settings, needed for a live project |
| `VITE_SENTRY_DSN` | Sentry browser DSN. Empty turns monitoring off. |
| `VITE_SENTRY_ENVIRONMENT`, `VITE_SENTRY_RELEASE` | Optional labels |

### Connect the live database

1. Create a Cloud Firestore database in the Firebase project.
2. Deploy the rules: `npx firebase-tools@16.0.1 deploy --only firestore:rules --project <project-id>`. This replaces any rules the database already has.
3. Set `FIREBASE_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS` in the shell and run `npm run matchday -- seed --live`.
4. Set `VITE_DATA_SOURCE=firestore` and the `VITE_FIREBASE_*` values on the host, then deploy again.

## Status

| Item | State |
| --- | --- |
| GitHub Actions (`.github/workflows/lab6-hw3-ci.yml`) | Passing on commit `9b365f3` |
| Lighthouse accessibility on the public URL | 100, twice on 2026-12-24 |
| Realtime updates | Verified on the emulator. Live project outstanding. |
| Sentry | Payload verified locally. Real project outstanding. |

Details and dates are in [docs/verification.md](docs/verification.md).

## Limitations

- The owner publishes sample results by hand. There is no real results feed.
- The JavaScript bundle is over 500 kB before compression, mostly the Firebase and Sentry SDKs.
- Every visit is traced, which suits a small course project but not a busy site.
