TASK DECOMPOSITION — Lab 6 Homework 3
Project: Man Dan FC Streak Tracker, CI/CD & Observability
Scope: Homework 3 only
Plan status: Draft pending repository and authorized service verification
Task status: See the task overview table.
Planning assumptions
- The expected project directory is LAB6/Homework3 inside the existing shared repository. T01 must confirm the actual Git root, current branch, existing files, scripts, Node/npm versions and any unpushed changes.
- Preserve existing Git history, repository-root instructions, other homework folders and existing compatible files. Do not initialize a nested Git repository.
- Paths below are proposed relative to the HW3 project unless explicitly marked repository-root. Confirm paths and package versions before modifying files. Do not overwrite unknown files. Change task boundaries only with user approval.
- Use React 19, Vite, strict TypeScript and Zod. Select one authorized shared realtime provider in T07, based on available services. Do not assume existing credentials or write permissions. Prefer reusing a suitable authorized service; keep provider-specific paths conditional until selection.
- Use clearly labelled synthetic/demo data unless an authorized, reliable real source is available.
- All code, UI text, identifiers, comments, tests, documentation and commit messages must be in English. Never request or commit real secrets.
- The actual lecture deck and local repository have not been inspected. The plan is based on the supplied HW3 specification; no tasks, tests, CI results or deployment are claimed completed.
Task overview
ID	Task	Status	Dependencies
T01	Inspect repository and establish project documentation	Done	None
T02	Establish React 19 and strict TypeScript toolchain	Done	T01
T03	Define validated domain contracts and demo fixtures	Done	T02
T04	Implement and test current losing streak calculation	Done	T03
T05	Implement and test standings and rank movement	Done	T03
T06	Build accessible responsive dashboard	Done	T04, T05
T07	Configure one shared realtime data service	Done	T03, T06
T08	Integrate realtime subscription and reaction stories	Done	T06, T07
T09	Add Sentry monitoring and Core Web Vitals	Done	T08
T10	Add E2E tests and GitHub Actions quality gates	Done	T09
T11	Deploy and verify the public application	Blocked	T10
T12	Complete portfolio documentation and final audit	Blocked	T11
T01 — Inspect repository and establish project documentation
Status: Done
Verification notes: Git root is MSIS207_Practice, branch main, Node 24.14.0, npm 11.9.0. Homework3 held only the two planning documents, so T02 scaffolds a new project and reuses the Exercise3.1 tool configuration. AGENTS.md is kept local and is not committed.
Objective: Confirm the existing workspace and establish an approved implementation baseline without modifying unrelated exercises.
Prerequisites: Access to the local shared repository in VS Code and PowerShell.

Affected paths:
- TASK_DECOMPOSITION.md
- Project_rules.md (create only if absent)
- AGENTS.md (create only if absent; preserve parent rules)
- AI_FAILURE_AUDIT.md (blank outline only, if absent)
Acceptance criteria:
- Confirm the HW3 working directory, repository root, Git status, branch, recent commits, Node and npm versions.
- Inspect existing files/configuration and determine whether the project needs scaffolding or adaptation.
- Confirm this plan's paths and scope; obtain user approval for any necessary task-boundary revision.
- Document English technical rules and a blank audit template; do not invent audit incidents.
- No existing unrelated changes are staged or altered.
Verification (PowerShell):
Get-Location
Get-ChildItem -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
Get-Content TASK_DECOMPOSITION.md
git diff --check
Proposed commit: docs(hw3): establish implementation plan and project rules
T02 — Establish React 19 and strict TypeScript toolchain
Status: Done
Verification notes: typecheck, lint, test (1 smoke test) and build pass. The app rendered in a browser at the dev URL with no console errors. Installed: React 19.3.1, Vite 7.3.8, TypeScript 5.9.3, Vitest 4.1.12. Rollup is pinned to 4.70.2 because Windows Application Control blocked a newer native binary on this machine.
Objective: Create or adapt the minimal application foundation with reliable build, lint, typecheck and unit-test commands.
Prerequisites: T01; Node/npm version compatible with the installed Vite and other dependencies.

Affected paths:
- package.json, package-lock.json, .gitignore
- vite.config.ts, TypeScript and ESLint configuration
- index.html, src/main.tsx, src/App.tsx, initial styles
- Vitest configuration and smoke test as needed
Acceptance criteria:
- React 19 mounts through createRoot within StrictMode.
- TypeScript strict mode is enabled; no unsafe any, suppressed compiler errors or placeholder quality scripts.
- Vite, ESLint and Vitest use verified compatible installed versions and supported APIs.
- Reproducible npm lockfile; npm scripts include dev, typecheck, lint, test (non-watch), and build.
- Ignore local environment secrets, dependencies, generated output and test artifacts; allow safe example configuration.
- App runs and all initial checks pass.
Verification (PowerShell):
npm ls react react-dom vite typescript vitest eslint --depth=0
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
Open the displayed development URL and verify the application renders.

Proposed commit: chore(hw3): establish strict React and Vite toolchain
T03 — Define validated domain contracts and demo fixtures
Status: Done
Verification notes: typecheck, lint, test (27 tests) and build pass with Zod 4.6.7. The canonical rule is in src/domain/canonical.ts: the higher version wins, and serialized content breaks a tie. Fixtures describe one synthetic ten-team season.
Objective: Establish canonical typed records and validation rules for the tracker before computing metrics or connecting the service.
Prerequisites: T02.

Affected paths:
- package.json, package-lock.json (Zod)
- src/domain/schemas.ts
- src/domain/types.ts (if needed)
- src/data/demoFixtures.ts
- src/domain/schemas.test.ts
Acceptance criteria:
- Zod schemas define stable unique IDs, valid dates, home/away teams, nonnegative integer final scores, match statuses, standings snapshots and fan reaction stories linked to matches.
- Non-final games can represent unavailable scores; completed games require valid scores.
- Validation rejects malformed dynamic data; schema-derived types agree with strict TypeScript.
- Canonical record identity and correction/version semantics are documented, including deterministic resolution of duplicates.
- Fixtures are deterministic, explicitly synthetic, versioned as appropriate, and include a tracked-team identifier and both current/previous standings snapshots.
- Schema tests cover valid records, invalid scores, invalid statuses, malformed snapshots and malformed reaction stories.
Verification (PowerShell):
npm ls zod --depth=0
npm test
npm run typecheck
npm run lint
npm run build
Proposed commit: feat(hw3): define validated tracker data contracts and fixtures
T04 — Implement and test current losing streak calculation
Status: Done
Verification notes: typecheck, lint and test pass (45 tests, 18 of them for match logic). The streak is recomputed from canonical matches on every call and no counter is stored.
Objective: Compute the current consecutive losing streak from canonical completed matches.
Prerequisites: T03.

Affected paths:
- src/domain/matches.ts
- src/domain/matches.test.ts
Acceptance criteria:
- Resolve the tracked team's result from the correct home/away perspective; exclude games involving neither tracked team.
- Deduplicate matches by stable ID and select authoritative corrections according to the canonical record policy.
- Sort eligible completed games chronologically with deterministic ordering for ties.
- Count consecutive losses backward from the latest eligible match; stop at a win or draw.
- A latest win/draw resets the streak to zero; no eligible matches has an explicit empty state.
- Expose recent results and dates; distinguish a current streak from any optional all-time metric.
- Unit tests cover consecutive losses, reset on win/draw, home/away, unsorted records, duplicates, corrected records, non-final matches, unrelated teams and empty data.
Verification (PowerShell):
npm test
npm run typecheck
npm run lint
Proposed commit: feat(hw3): calculate current losing streak from canonical matches
T05 — Implement and test standings and rank movement
Status: Done
Verification notes: typecheck, lint and test pass (67 tests, 22 of them for standings). Official ranks must be exactly 1..N. Tables without ranks use points, goal difference, goals scored, then team ID.
Objective: Derive Man Dan FC's league position, rank movement and second-from-bottom status without hardcoding a rank.
Prerequisites: T03.

Affected paths:
- src/domain/standings.ts
- src/domain/standings.test.ts
Acceptance criteria:
- Use official ranks when provided; document and apply a deterministic tie-break for synthetic rankings.
- Identify the tracked team using its stable identifier.
- Derive the second-from-bottom position as N - 1 for at least two ranked teams.
- Define rank movement as previous rank minus current rank: positive means improvement, negative means decline, zero means unchanged.
- Return explicit missing-data states when a team, previous snapshot or valid current rank is unavailable.
- Validate or reject inconsistent ranking records rather than silently producing an incorrect indicator.
- Tests cover two-team, one-team and empty cases; ties, missing history, improvement/decline/no change, and entering/leaving second-from-bottom.
Verification (PowerShell):
npm test
npm run typecheck
npm run lint
Proposed commit: feat(hw3): derive standings position and rank movement
T06 — Build accessible responsive dashboard
Status: Done
Verification notes: typecheck, lint, test (76 tests) and build pass. Checked in Chromium at 1280 px and 320 px: no console errors, visible focus on the scrollable table, and no page-level horizontal overflow after hidden table labels were contained.
Objective: Render the tracker metrics, recent matches, standings and fan reaction stories using deterministic demo fixtures.
Prerequisites: T04 and T05.

Affected paths:
- src/App.tsx
- src/components/StreakSummary.tsx
- src/components/RecentMatches.tsx
- src/components/StandingsTable.tsx
- src/components/ReactionStories.tsx
- src/components/DataStatus.tsx
- src/styles.css or existing stylesheet
Acceptance criteria:
- Semantic responsive dashboard uses the computed domain functions rather than hardcoded streak/rank values.
- Current streak KPI, recent results and dates, standings, highlighted tracked team, explanatory rank movement and match-linked stories are visible.
- Display a clear synthetic/demo label; do not imply a connected live feed at this stage.
- Accessible headings, labels, semantic table, keyboard-operable controls, visible focus, readable contrast and meaningful status text; information does not depend on color alone.
- Render honest loading, empty, error and disconnected states; stable React keys and responsive layouts.
- Manual desktop/mobile and keyboard checks are completed. Final accessibility scoring is deferred to T11.
Verification (PowerShell):
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
Check dashboard rendering, responsive layout, keyboard navigation, focus, and deterministic fixture values in a browser.

Proposed commit: feat(hw3): build accessible streak and standings dashboard
T07 — Configure one shared realtime data service
Status: Done
Verification notes: Provider: Cloud Firestore (firebase 13.5.1, firebase-admin 14.7.0). typecheck, lint, test (80 tests) and build pass. The emulator suite (npm run test:emulator, 7 tests) passes: two independent clients receive one update, client writes are denied, owner writes succeed and older versions are skipped. The live Firebase project refused Firestore access, so live provider verification is outstanding and belongs to T11.
Objective: Establish a genuine authorized shared data source for matches, standings and reaction stories.
Prerequisites: T03, T06; confirm one available authorized service and its configuration.

Affected paths (final provider-specific names confirmed in T07):
- src/data/realtimeRepository.ts
- src/data/providers/<selected-provider>.ts
- .env.example, package.json, package-lock.json
- Provider-specific configuration, access rules, emulator/test configuration or trusted service scripts as required
- Provider integration/security tests
Acceptance criteria:
- Verify deployed/installed versions and official provider APIs before implementation.
- Choose one coherent integration: reuse an authorized Firestore setup, or a suitable authorized existing backend/event service; no unnecessary second provider.
- Shared data source supports fetching and subscribing to matches, standings snapshots and corresponding stories.
- Provide deterministic emulator/test setup and a controlled demo update mechanism.
- Production mutations are restricted to authenticated authorized roles or a trusted owner-only service; no unrestricted public writes.
- Secrets remain local or server-side. Only safe public client settings belong in Vite environment variables.
- Establish a real two-client provider verification when configured; distinguish emulator/fixture tests from live provider checks. If service authorization is unavailable, report the blocker and do not mislabel a mock as live.
Verification (PowerShell):
npm run typecheck
npm run lint
npm test
npm run build
Run the selected provider's documented emulator/security commands after selection; verify authorized writes, denied unauthorized writes and read/subscription behavior. Do not embed credentials in commands or commit them.

Proposed commit: feat(hw3): configure authorized shared realtime data service
T08 — Integrate realtime subscription and reaction stories
Status: Done
Verification notes: typecheck, lint, test (93 tests) and build pass. Environment used: local Firestore emulator with two separate Chromium contexts. Both clients received a loss (streak 4 to 5, rank 9 to 10), a correction (streak 0) and a win (rank 7). One client went offline, reported it, and caught up after reconnecting. A stale resend wrote 0 records, and a 100-step burst left 105 unique stories with no duplicates and an unchanged streak. The live project is not verified yet (T11).
Objective: Drive the dashboard from validated live updates with correct synchronization and lifecycle management.
Prerequisites: T06, T07.

Affected paths:
- src/hooks/useTrackerData.ts
- src/data/mergeTrackerRecords.ts
- src/data/mergeTrackerRecords.test.ts
- src/hooks/useTrackerData.test.tsx (or equivalent integration tests)
- src/App.tsx, affected dashboard components
Acceptance criteria:
- Subscribe to shared match, standings and story data; handle initial read/subscription races without dropping or reverting newer records.
- Validate realtime payloads; merge and deduplicate by stable identity and authoritative version; handle corrections and recompute derived streak and standings.
- Show corresponding reaction stories by match ID, distinguish demo content, and never generate misleading real news.
- Handle invalid events, loading, disconnected/reconnecting, errors, retry and cleanup/unsubscribe; StrictMode must not leave duplicate listeners.
- Expose meaningful connection/status announcements without excessive interruptions.
- Tests cover ordering, duplicate events, stale data, corrections, initial-load races, cleanup and empty/error states.
- Verify a controlled update propagates across two independent clients connected to the same authorized data source or emulator; record which environment was used.
Verification (PowerShell):
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
Open two independent browser sessions and apply an authorized controlled matchday update. Check both clients' changes, corrected metrics, reaction stories and connection status.

Proposed commit: feat(hw3): synchronize dashboard with validated realtime updates
T09 — Add Sentry monitoring and Core Web Vitals
Status: Done
Verification notes: Sentry React 11.29.0. typecheck, lint, test (95 tests) and build pass. A production build with a local test DSN sent one uncaught error, one error-boundary event and exactly one LCP, INP and CLS value (LCP and INP in milliseconds, CLS unitless), with no user data and no URL query. The SDK records these metrics itself, so setMeasurement from the lecture is not used. No real Sentry project was configured, so live telemetry is outstanding and belongs to T11. The T09 files were committed inside ad4747e together with Homework 1 changes, because both were staged at the same time.
Objective: Implement supported error monitoring, tracing and actual browser performance telemetry.
Prerequisites: T08; authorized Sentry configuration for live verification.

Affected paths:
- package.json, package-lock.json
- src/observability/sentry.ts
- src/main.tsx, src/App.tsx or error-boundary component
- .env.example
- Observability tests/configuration as applicable
Acceptance criteria:
- Use the verified supported Sentry React SDK API, VITE_SENTRY_DSN, browser tracing integration and React error boundary.
- Restrict trace propagation targets to intended origins; prevent private data, tokens and unnecessary personal information from being sent.
- Record actual LCP and INP with time units, CLS as unitless; avoid duplicated metrics when combining SDK and web-vitals instrumentation.
- Show a usable fallback on rendering failure and preserve normal operation without optional monitoring configuration in deterministic tests.
- Recognize lecture targets: LCP <= 2.5 s, INP <= 200 ms and CLS <= 0.1; do not infer production percentiles from one run.
- Confirm a controlled error and real CWV telemetry in the authorized Sentry project when configured. Use only controlled synthetic update bursts, not disruptive production load tests.
- Record telemetry availability honestly if credentials or traffic are insufficient.
Verification (PowerShell):
npm ls @sentry/react --depth=0
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
With authorized client configuration, exercise a safe test error and interact with the app; confirm actual event/telemetry in Sentry. Do not retain a public arbitrary error trigger.

Proposed commit: feat(hw3): instrument errors tracing and core web vitals
T10 — Add E2E tests and GitHub Actions quality gates
Status: Done
Verification notes: After a clean npm ci: typecheck, lint, test (95 tests), build and test:e2e (10 tests) pass. The E2E suite also passed three times in a row (30 of 30). E2E uses demo data and a fake Sentry address, so it does not verify the live services. The workflow is .github/workflows/lab6-hw3-ci.yml. Its first GitHub run (51579550819) passed on commit 9b365f3.
Objective: Establish deterministic browser tests and enforce real quality checks through repository-level CI.
Prerequisites: T09.

Affected paths:
- package.json, package-lock.json
- playwright.config.ts
- e2e/dashboard.spec.ts and deterministic test fixtures/support
- Repository-root .github/workflows/ci.yml or a safe HW3-scoped equivalent
- .gitignore (if additional test artifacts need exclusion)
Acceptance criteria:
- Headless Playwright Chromium tests cover real dashboard rendering, accessible controls/table, expected fixture-derived streak and standings, controlled update behavior, and relevant empty/error states.
- Tests use deterministic fixtures/emulators and need no production secrets; differentiate mocked integration from actual shared provider verification.
- CI runs on relevant push/pull_request events with correct project working directory and lockfile cache location.
- CI steps run npm ci, strict typecheck, ESLint, Vitest, production build, Chromium installation and headless E2E.
- Preserve existing workflows and unrelated homework configuration; do not weaken quality gates to obtain a pass.
- Local quality checks pass; actual GitHub Actions result is verified after an authorized push. If not pushed, mark remote CI verification pending.
Verification (PowerShell):
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
Inspect the workflow in the actual repository root. After an authorized push, inspect the real GitHub Actions run.

Proposed commit: ci(hw3): enforce quality gates and deterministic browser tests
T11 — Deploy and verify the public application
Status: Blocked
Verification notes: Deployed to https://man-dan-fc-streak-tracker.vercel.app in demo mode. Public load, refresh, keyboard use and responsive layout are checked, Lighthouse accessibility is 100, and GitHub Actions passed on 9b365f3. Blocked: the Cloud Firestore API is not enabled in the Firebase project and needs its owner, and no Sentry DSN is available. Live updates, live rules and real telemetry are therefore not verified. Evidence: docs/verification.md.
Objective: Publish a working application with an authorized data connection and verify actual accessibility and monitoring.
Prerequisites: T10; approved deployment platform and authorized provider/Sentry configuration.

Affected paths:
- Provider-specific deployment configuration if required (selected and verified before editing)
- .env.example if final public configuration differs
- docs/verification.md or equivalent evidence notes
- Safe deployment scripts/configuration, if needed
Acceptance criteria:
- Public URL is genuinely deployed on an authorized platform without creating paid resources without permission.
- Production configuration uses only necessary public client variables; real secrets remain outside version control.
- Production build passes; public URL loads directly and refreshes successfully.
- Real shared updates propagate across two clients; unauthorized writes remain denied.
- Verify actual Sentry test events and supported CWV telemetry when available; record measurements, units, environment and limitations.
- Run Lighthouse accessibility on the deployed URL, target score >= 95, fix genuine issues and rerun. Save actual result/date; avoid committing generated build artifacts or reports containing private data.
- Perform manual keyboard, focus, contrast, responsive and status checks against the WCAG 2.2 AA target; a Lighthouse score alone is not proof of full compliance.
- Confirm actual CI status if a workflow was pushed, and record any unresolved deployment/CI/monitoring blocker rather than claiming success.
Verification (PowerShell):
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
Follow the selected platform's verified deployment commands or console steps. Open the real public URL, refresh it, test two-client synchronization, view Sentry, run Lighthouse and inspect actual GitHub Actions results.

Proposed commit: chore(hw3): configure deployment and record verification evidence
T12 — Complete portfolio documentation and final audit
Status: Blocked
Verification notes: README.md and docs/verification.md are written and list the outstanding items. Blocked by T11: the live realtime and Sentry evidence is missing, and the audit entries are still to be written by the owner.
Objective: Deliver a reproducible project with truthful evidence and a concise defense checklist.
Prerequisites: T11.

Affected paths:
- README.md
- TASK_DECOMPOSITION.md
- Project_rules.md, AGENTS.md only if an approved factual clarification is necessary
- AI_FAILURE_AUDIT.md (user-written genuine incident entries only)
- docs/verification.md if factual evidence needs updating
Acceptance criteria:
- English README explains HW3 scope, architecture/data flow, domain calculation rules, provider/security design, local setup, safe environment placeholders, commands, tests and deployed URL.
- Include actual CI, Lighthouse (>= 95 target), live update and Sentry verification evidence, with limitations and pending items clearly labelled.
- Audit contains only real qualifying incidents personally recorded by the user; do not invent failures, hashes, outcomes or claims. Retrieve real remediation hashes using Git when applicable.
- Verify no real environment files, credentials, dependencies, builds or unrelated exercise files have been committed.
- Task statuses accurately reflect completed checks and any remaining blockers; mark T12 Done only when verified.
- Provide a short Vietnamese defense checklist covering streak logic, rank movement, realtime deltas/cleanup, Zod validation, CI, accessibility, Sentry/CWV and actual deployment status.
Verification (PowerShell):
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
git status -sb
git diff --check
git log -12 --oneline
Recheck the public URL, CI run and recorded evidence where access is available.

Proposed commit: docs(hw3): finalize portfolio readme and truthful audit
Execution and commit protocol
1. Work on exactly one task at a time, starting with the first Pending task. Provide exact PowerShell commands and complete contents of every new or changed file. Ask for only the minimum missing local information; never request uploads or secret values.
2. Before writing code that depends on a package/provider, verify actual installed versions and current official supported APIs. Do not invent functions or suppress checks.
3. Run the task-specific verification commands locally. Passing is reported by the user, not assumed. If a test fails, remain on the current task.
4. Only after its acceptance checks are confirmed, update both the overview row and task status to Done (or record a genuine blocker without marking Done). Include the complete updated plan and stage it with that task.
5. From the verified Git root or HW3 working directory, stage only exact task paths (adjust repository-root paths explicitly). Run:
git status -sb
git diff --check
git add -- <explicit-task-paths>
git diff --cached --check
git diff --cached
git commit -m "<proposed-task-message>"
git log -1 --oneline
git status -sb
Replace angle-bracket placeholders with concrete paths and the actual task message before executing. Inspect staged changes before committing. No blind git add ., nested Git initialization, destructive reset, force-push, amend or empty commits. Commit locally by default; push only to the verified remote/branch with user authorization, and obtain approval before publishing unrelated pre-existing commits.
6. For real qualifying AI-generated failures, remind the user to fill their audit template personally. Use git log -1 --format=%h after the verified remediation commit to obtain its real hash. Never invent incidents.
7. Stop after each task. On "xong", "done" or "Txx xong", accept the user's completion report and begin the next unfinished task without extra proof requests. If the user reports an error or incomplete work, finish that task before advancing.