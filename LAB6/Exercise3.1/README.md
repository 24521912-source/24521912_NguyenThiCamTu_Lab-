# Lab 6, Exercise 3.1 — Repository Verification Rules and CI Gates

A small React 19 task tracker used as a focused fixture for repository-level engineering rules and four automated verification gates. Users can add, complete and remove tasks. Titles are normalized, and empty, overlong and duplicate titles are rejected. The app needs no backend and no credentials.

The engineering rules for this exercise are in `Project_rules.md`, section 12.

## Setup

Requirements: Node.js 24 and npm 11 (verified with Node 24.14.0 and npm 11.9.0).

```powershell
Set-Location LAB6/Exercise3.1
npm ci
npx playwright install chromium
npm run dev
```

`package.json` pins `rollup` to `4.70.2` through `overrides`. On the development machine, Windows Application Control blocked a newer native rollup binary.

## Verification gates

| Gate | Command | CI job name |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` | `Strict TypeScript` |
| ESLint | `npm run lint` | `ESLint` |
| Vitest | `npm run test` | `Vitest` |
| Playwright E2E (headless) | `npm run test:e2e` | `Playwright E2E` |
| Production build (additional) | `npm run build` | `Production build` |

- `typecheck` runs `tsc --noEmit` for `tsconfig.app.json` (app and unit tests) and `tsconfig.node.json` (Vite and Playwright config, E2E tests).
- `test` runs `vitest run` in jsdom: 9 unit tests for `src/tasks.ts` and 5 component tests for `App`.
- `test:e2e` starts Vite on `127.0.0.1:4231` (`--strictPort`, no server reuse) and runs 2 headless Chromium flows that use labelled inputs, buttons, checkboxes, `role="alert"` and `role="status"`.
- Local Windows note: on this machine Windows Application Control blocks the bundled Playwright Chromium (`spawn UNKNOWN`). Run E2E against the installed Google Chrome instead:

  ```powershell
  $env:PLAYWRIGHT_CHANNEL = 'chrome'; npm run test:e2e
  ```

  CI does not set this variable and uses the bundled Chromium.

## GitHub Actions workflow

GitHub only discovers workflows at the repository root, so the workflow is `.github/workflows/lab6-ex31-ci.yml` (the only root-level change).

- Triggers: `push` and `pull_request`, filtered to `LAB6/Exercise3.1/**` and the workflow file itself.
- `permissions: contents: read`; checkout uses `persist-credentials: false`; no secrets.
- `actions/checkout@v7` and `actions/setup-node@v7` (latest releases verified on 2026-12-14), Node 24, npm cache keyed on `LAB6/Exercise3.1/package-lock.json`.
- Each gate is a separate job with its own `npm ci`, so each reports its own status check. Timeouts: 10 minutes, 20 minutes for E2E.
- The E2E job installs Chromium with system dependencies: `npx playwright install --with-deps chromium`.
- No `continue-on-error`, `|| true` or retries.

### Enabling required status checks

Not changed by this exercise. The owner would enable it in GitHub: Settings → Rules → Rulesets (or Branches → Branch protection rule) for `main` → Require status checks to pass → add `Strict TypeScript`, `ESLint`, `Vitest` and `Playwright E2E` (optionally `Production build`). The check names appear only after the workflow has run once on GitHub.

## Results

### Local (2026-12-14, Windows, after a clean `npm ci`)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed (exit code 0) |
| `npm run lint` | Passed (exit code 0) |
| `npm run test` | Passed, 2 files, 14/14 tests |
| `npm run test:e2e` (with `PLAYWRIGHT_CHANNEL=chrome`) | Passed, 2/2 tests |
| `npm run build` | Passed |
| Workflow YAML | Parsed successfully; 5 jobs, `push` and `pull_request` triggers |

### Remote CI

Not run. Nothing was pushed as part of this exercise. A local pass does not prove a remote pass: the runner uses Linux, a fresh cache and the bundled Chromium instead of local Chrome.

## Regression evidence

A temporary, uncommitted defect made `countRemaining` return `tasks.length`.

- Vitest: exit code 1, 2 failed and 12 passed. `counts only unfinished tasks` failed with `AssertionError: expected 2 to be 1`.
- Playwright: 1 failed and 1 passed. Expected `1 task remaining`, received `2 tasks remaining`.
- After `git checkout -- src/tasks.ts`: Vitest 14/14, Playwright 2/2, typecheck and lint passed.

## Limitations

- The rules live in `Project_rules.md` as required by this submission format, not in the standard rules filename from the lecture, so tools will not discover them automatically.
- Workflow validation was a YAML parse plus a local run of the same commands. No GitHub-side linter or real Actions run was used.
- Local E2E used Google Chrome, while CI uses the bundled Chromium.
- The app has no external services, so there are no mocks or emulators to separate from live checks.
- Accessibility was checked through role- and label-based tests only, not a full WCAG audit.
