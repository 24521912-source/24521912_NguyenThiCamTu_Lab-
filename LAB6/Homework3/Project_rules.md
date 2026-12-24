Project Rules — Lab 6, Homework 3
1. Project scope
Homework 3 is the Man Dan FC Streak Tracker, CI/CD and Observability project. Its goal is a deployed, accessible football dashboard that tracks consecutive losses, second-from-bottom standings movement and post-match fan reaction stories, with reproducible automated quality gates and real monitoring.

The main specification is on Lab 6 slide 21. Slide 32 provides its CI and Sentry code contract (it is labelled "Homework 6" in the lecture but is explicitly referenced by slide 21). Follow the related verification and audit requirements on slides 15, 18 and 33. The larger six-lab capstone, bonus assignments, HW1 media upload and HW2 custom MCP server are outside this homework's scope.

Use clearly labelled sample or demonstration match data unless an authorized, reliable live results source is available. Do not present fictional scores, standings or fan comments as verified real-world facts. "Live" refers to actual updates propagated through the implemented data source, not merely a static dashboard labelled live.
2. Technology and working structure
- React 19 with Vite and createRoot, TypeScript strict mode, Zod and responsive accessible CSS.
- An appropriate shared real-time data source and typed subscription layer. Prefer an existing authorized Firebase/Firestore configuration or an existing Express, MongoDB and Pusher integration from earlier labs when practical. Use one coherent architecture; do not rebuild unrelated services.
- Sentry React SDK with browser tracing and actual Core Web Vitals instrumentation (LCP, INP and CLS).
- ESLint, Vitest, Playwright, Lighthouse and GitHub Actions.
- A supported deployment platform that can serve the frontend and any required data services. Choose a practical solution using available services and the existing repository rather than adding paid resources unnecessarily.
Inspect the repository, package manifests, lockfiles and available service configuration before selecting dependencies. Verify installed package exports and use documented compatible APIs. Use English for code, comments, UI labels, tests, documentation and commit messages. Keep the project straightforward and easy to defend.
3. Task plan and Git workflow
Follow the owner-supplied TASK_DECOMPOSITION.md in order. Preserve its task IDs and commit boundaries. Update only task status and factual verification notes; do not create, reorder or replace the plan independently. Every completed task must have one meaningful atomic commit containing its implementation, relevant tests and status update.

Work in the correct Homework3 folder of the existing repository. Preserve other exercises, shared root rules and Git history. Do not create a nested Git repository. Review and stage only current-task files; do not commit environment secrets, local working notes, browser artifacts, generated builds or dependencies. Use the existing configured Git identity and accurate Conventional Commit messages. Do not rewrite Git history or push unrelated work without approval.
4. Typed match and standings contracts
Define consistent Zod schemas and TypeScript types for:
- Match ID, kickoff or completion date, home and away teams, scores and match status.
- Standings rows, stable team ID, rank, points (and other tie-break fields where available), and a snapshot timestamp or version.
- Fan reaction stories with stable IDs, associated match ID, text/author label, creation date and optional image only if appropriate.
Use stable IDs for records and ISO timestamps with a consistent sorting rule. Validate data at external boundaries and handle invalid, missing or empty records without crashing. Distinguish completed fixtures from scheduled, postponed, abandoned or in-progress games. Reject impossible scores and malformed table rows.

Keep calculations in pure, testable functions, separate from React presentation and real-time transport. Avoid counters maintained by fragile incremental state that can diverge after updates.
5. Man Dan FC losing-streak logic
The main counter represents the number of consecutive completed match losses ending at the most recent completed match.
- Filter the records to the tracked team and eligible completed fixtures.
- Order matches chronologically using a deterministic timestamp and stable tie-breaking rule; do not rely on array arrival order.
- Determine win/draw/loss from the tracked team's perspective whether it played home or away.
- Start at the newest eligible result and count consecutive losses until encountering a win or draw. A win or draw resets the current streak to zero.
- Ignore scheduled and other non-final games. Do not count duplicated IDs twice. If a final result is corrected, recompute the counter from canonical records.
- If no eligible result exists, show an explicit empty or zero state rather than inventing a record.
Display the current streak clearly, alongside recent match results and their dates. Optional historical maximum streak must have a separate label and must not replace the current streak.
6. Standings and relegation tracker
Show an actual standings snapshot with stable row keys, team name, rank and available league statistics. Highlight Man Dan FC and indicate its position relative to the bottom of the table.
- For a table of N ranked teams, the second-from-bottom position is rank N - 1 when N is at least 2. Handle bottom, above-second-bottom and missing-team cases distinctly.
- Use the latest valid official rank when supplied. If computing ranks locally from sample points and tie-break data, declare and consistently apply the ranking rules. Do not arbitrarily infer official league tie-break rules.
- Compare the most recent standings snapshot with prior data. Clearly label the direction and amount of rank movement; for example, previous rank 10 to current rank 8 is an improvement of two places. Do not show a fabricated delta if previous data is unavailable.
- Update the highlight, rank and movement after a genuine data update, without resetting unrelated UI. Show snapshot time and connection/loading/error state.
The lecture's second-from-bottom scenario is the intended demonstration, not a reason to hardcode a permanent position. Test moving into and out of that position.
7. Real-time updates and fan reaction stories
Use a real shared subscription or event channel for match results, standings updates and fan reaction stories. Reuse an authorized existing service when available; otherwise document the chosen provider and configuration. Real multi-client propagation should be verifiable. A local mock or timer is useful for tests but must be explicitly labelled and must not be presented as a live production connection.

If Firebase/Firestore is used, reuse only the correct authorized Firebase web app configuration, initialize once, validate snapshots, unsubscribe listeners and restrict database writes through security rules and authenticated authorized roles. Do not expose service-account credentials. If Express/MongoDB/Pusher is used, validate external data, protect writes, publish canonical changes only after persistence, validate event payloads and handle reconnects and listener cleanup.

Deduplicate updates by record identity, reconcile newer versions/corrections, and handle initial-load versus subscription races. Do not refetch the whole dataset for every event when delta updates are available. A single genuine update must not duplicate a story or increment a streak twice.

Present post-match fan reaction stories associated with the appropriate completed match. Use clearly labelled sample content where real authorized material is unavailable. Provide a readable empty state. If story submission or match editing is implemented, authorize and validate mutations on the server/data service; do not expose an unauthenticated production write panel. A controlled owner-only update tool or seeded demonstration is sufficient.
8. Frontend accessibility and interaction
Use a responsive semantic dashboard with a prominent current losing-streak count, recent matches, league table, standings movement and reaction story list. Arrange content logically, prioritizing readability over decorative effects.

Use accessible landmarks, headings, native buttons and table semantics, labelled inputs when applicable, readable contrast, visible keyboard focus, meaningful image alt text and adequate touch targets. Do not rely on color alone for win/loss, rank movement or danger states. Use accessible status announcements for meaningful updates without announcing each event repeatedly. Include loading, empty, error and disconnected states.

Mount through React 19 createRoot, keep StrictMode and strict TypeScript enabled, use stable keys, and clean up subscriptions. Avoid unsafe any, suppressed compiler errors, deprecated ReactDOM.render and unnecessary effects for derived values.

Target WCAG 2.2 AA and an actual Lighthouse accessibility score of at least 95 on the deployed dashboard. A Lighthouse score is one quality metric, not a complete WCAG conformance audit. Check keyboard navigation and relevant accessibility behaviors manually and with Playwright.
9. Sentry and Core Web Vitals
Initialize Sentry React once using the supported SDK API and VITE_SENTRY_DSN. Configure browserTracingIntegration() and an appropriate React error boundary with a useful fallback. Restrict trace propagation to the actual authorized API origins. Use a reasonable sample rate appropriate for the environment; the lecture uses 1.0 for its demonstration, but production sampling may be adjusted and documented.

Measure real browser Core Web Vitals: LCP, INP and CLS, using the SDK's supported browser tracing instrumentation and, where appropriate, the supported web-vitals API. Avoid duplicate reporting if the SDK already captures the metric. Use correct measurement units: LCP and INP are time values, while CLS is unitless. Do not copy the lecture's generic millisecond measurement for every metric without checking this distinction.

Use the lecture thresholds for interpretation: LCP 2.5 seconds, INP 200 ms and CLS 0.1 as good-target boundaries. Do not fabricate timing data or claim a representative production percentile from one local session. Verify a safe test exception and actual telemetry in the configured Sentry project when credentials are available. Record event IDs or screenshots locally if useful, without exposing sensitive content.

Configure safe environment/release identifiers as appropriate. Do not attach private user data, passwords, tokens, raw request bodies or unnecessary personal details to error events. Vite client variables are publicly visible; a Sentry browser DSN is client configuration, but auth tokens and other privileged credentials belong only in protected local/CI secrets.

Test under a controlled burst of synthetic matchday updates to check for duplicate records, excessive renders and usable interaction. Do not run disruptive load tests on unrelated or production services.
10. Automated verification and CI
Use meaningful npm scripts for strict TypeScript checking, ESLint, Vitest, Playwright and production build. Test actual streak edge cases, including zero matches, home/away losses, win/draw reset, ignored non-final fixtures, unsorted data, duplicate events and result correction. Test standings rank movement, second-from-bottom detection, changing table size, missing prior snapshot or team, and stable story deduplication.

Playwright should check real dashboard rendering, accessible interactions, responsive layout, match/streak/rank updates, loading/error or disconnected states, and absence of unexpected console errors. Test deterministic local fixture data without depending on production keys. Use mock/emulator tests separately from live service smoke tests.

Create a GitHub Actions CI quality workflow at the actual repository root (the lecture calls it .github/workflows/ci.yml). In a shared lab repository, use a uniquely named scoped workflow or integrate safely into the existing one; configure the Homework3 working directory and lockfile cache correctly. Run on relevant push and pull_request events, install via npm ci, execute typecheck, lint, Vitest, production build, install Playwright Chromium and run headless Playwright tests. Do not overwrite unrelated workflows. Verify actual GitHub Actions results after pushing when access is available, and do not claim branch protection has been configured unless it really has.

Run Lighthouse against the actual production deployment for the required accessibility score. Record real score, tested URL, date and method, and fix identified issues. Keep any generated reports local unless the assignment asks for public evidence. Do not claim a passing score from an unrun test.
11. Deployment and documentation
Provide a working public deployment URL as required by slide 21. Use an authorized host and actual configured data service. Build and deploy the correct Homework3 application rather than unrelated exercises. Verify the URL, page refresh, accessible layout, live connection behavior, and Sentry telemetry when available. Do not open paid accounts, expose private credentials or silently request unnecessary permissions.

Provide .env.example with placeholders only and ignore actual environment files, private keys, tokens and generated artifacts. Use mock mode explicitly for local testing if live service credentials are missing. A mock build is not equivalent to a live integration.

Maintain Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md, AGENTS.md and an architecture README. Preserve existing repository-root rules; use homework-level rules if appropriate. The README should contain architecture, features, data source/demo status, local setup, environment placeholders, run/test commands, deployment URL, actual CI/Lighthouse/Sentry verification and known limitations.

Record only real failures in AI_FAILURE_AUDIT.md: original prompt, exact faulty output, architectural root cause, and manually verified correction with test results and remediation commit. Do not invent incidents or evidence.
12. Definition of done
HW3 is complete when the deployed dashboard correctly calculates and updates the current losing streak, identifies and updates the second-from-bottom standings scenario, displays post-match reaction stories, and responds to genuine data updates without duplication. The actual CI quality gates, relevant Vitest and Playwright tests, Lighthouse accessibility score >= 95, Sentry error monitoring and Core Web Vitals telemetry, deployment URL and required documentation must be verified. If an external service, public deployment or telemetry check is blocked, report the specific outstanding requirement instead of marking it complete.