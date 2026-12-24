# Lab 6 Mini Project: Task Decomposition

Git root: MSIS207_Practice. Project root: LAB6/MiniProject. All paths are relative to the project root unless stated otherwise.
Status values: Pending, In Progress, Completed, Blocked.

## T01. Plan and repository guardrails
- Status: Completed
- Notes: 2026-12-24. AGENTS.md exists locally and is excluded from Git at the owner's request.
- Objective: Record the plan, working rules and ignore rules.
- Files: TASK_DECOMPOSITION.md, AGENTS.md, AI_FAILURE_AUDIT.md, Project_rules.md, .gitignore
- Prerequisites: Repository check.
- Acceptance: Documents exist; env files are ignored; no unrelated path is staged.
- Verify: git check-ignore -v .env; git status -sb
- Commit: docs(lab6): define mini project plan and guardrails

## T02. Workspace scaffold, quality gates and CI baseline
- Status: Completed
- Notes: 2026-12-24. Clean npm ci, typecheck, lint, 2 tests and build pass. Reused: HW1 (auth, media, posts), HW2 (MCP, agent), HW3 (streak, standings, Sentry), Lab 5 Ex 3.2 (WebMCP). Recoil 0.7.7 crashes on React 19.3 (`ReactCurrentDispatcher` of undefined); the owner approved a small store on `useSyncExternalStore` instead. Rollup is pinned to 4.70.2 because Windows Application Control blocks newer native binaries. CI has not run on GitHub yet.
- Objective: Inventory reusable work, verify package compatibility (including Recoil with React 19) and create the npm workspaces.
- Files: package.json, package-lock.json, tsconfig and ESLint configs, apps/web, apps/api, packages/contracts, <git-root>/.github/workflows/lab6-miniproject.yml
- Prerequisites: T01
- Acceptance: Strict typecheck, lint, test and build pass from a clean install; CI is path-scoped and needs no secrets; any Recoil replacement is approved by the owner.
- Verify: npm ci; npm run typecheck; npm run lint; npm test; npm run build
- Commit: build(lab6): scaffold workspaces and quality gates

## T03. Shared contracts and dashboard domain rules
- Status: Completed
- Notes: 2026-12-24. 66 tests, typecheck and lint pass. Streak, rank and demo-season logic is reused from HW3.
- Objective: Define Zod contracts and pure losing-streak and rank-movement logic.
- Files: packages/contracts
- Prerequisites: T02
- Acceptance: Invalid data is rejected; tests cover home/away, draws, wins, duplicates, unsorted and non-final matches, corrections, rank N-1 and missing snapshots.
- Verify: npm test; npm run typecheck
- Commit: feat(contracts): add validated schemas and standings rules

## T04. API foundation, authentication and persistence
- Status: Completed
- Notes: 2026-12-24. 88 tests, typecheck, lint and build pass; tests use a real temporary replica set. The API process was started against a local replica set and answered 200, 200 and 401 as expected. Roles come from the server-side `MODERATOR_UIDS` list, because custom claims would need a service-account key. A token of a real signed-in user is checked in a later task.
- Objective: Build the Express 5 API with Firebase token verification, roles, restricted CORS, safe errors and Mongoose models.
- Files: apps/api, .env.example
- Prerequisites: T03
- Acceptance: 401 and 403 paths are tested; Post, Reel and Streak have createdAt descending and clientRequestId indexes; author identity is server-derived.
- Verify: npm test; npm run typecheck; npm run build
- Commit: feat(api): add authenticated MongoDB foundation

## T05. Signed direct media and post creation
- Status: Blocked
- Notes: 2026-12-24. The code is complete and 105 tests pass, including the real Cloudinary SDK for signing and for lookups against a local stand-in. Blocker: no Cloudinary credentials are configured, so the required real upload smoke check has not run. Fill `CLOUDINARY_*` in `apps/api/.env` to finish it.
- Objective: Sign direct uploads and persist only verified media references.
- Files: apps/api media and post modules, packages/contracts
- Prerequisites: T04, an authorized storage provider
- Acceptance: Type and size limits are enforced; upload identity is bound to the user; stored object metadata is checked; retries do not duplicate posts; no binary passes through Express.
- Verify: npm test; one real provider upload smoke check
- Commit: feat(media): add verified direct uploads and posts

## T06. Atomic petition and realtime pipeline
- Status: Completed
- Notes: 2026-12-24. 48 API tests pass on a real temporary replica set (40 simultaneous signers, 10 copies of one request, rollback, burst batching, publish retry). Live check with the real Pusher app and a local replica set: 30 simultaneous requests from 25 accounts gave count 25, 25 signatures and 26 validated deltas, about 0.6 s after commit.
- Objective: Add the idempotent demo petition and publish Change Stream deltas through Pusher.
- Files: apps/api petition and realtime modules, packages/contracts
- Prerequisites: T04, a MongoDB replica set, a Pusher app
- Acceptance: Concurrent requests count correctly; duplicate requests count once; emitted events are validated and canonical.
- Verify: npm test; real concurrency and Pusher smoke checks
- Commit: feat(realtime): add atomic petition and live deltas

## T07. Accessible web shell and client state
- Status: Completed
- Notes: 2026-12-24. 130 tests, typecheck, lint and build pass. Keyboard check in Chrome at 400 px and 1200 px: focus is visible, the drawer and sign-in dialog close with Escape and return focus to their button, focus is never trapped, and it moves to the content after navigation. A real Firebase ID token was accepted by the API (200), a tampered one gave 401 and a member who tried to moderate got 403; the temporary account was deleted.
- Objective: Build routing, theme tokens, split contexts, navigation drawer, dialogs and Firebase sign-in.
- Files: apps/web
- Prerequisites: T03, a Firebase web app
- Acceptance: Keyboard-only navigation works without traps; focus is visible and restored; reducers are pure; requests are aborted on cleanup.
- Verify: npm test; npm run build; manual keyboard check
- Commit: feat(web): add accessible application shell

## T08. Evidence and media hub (Track A)
- Status: Blocked
- Notes: Code complete. Typecheck, lint and build pass; npm test passes 145 tests. In Chrome against the live API, MongoDB, Firebase and Pusher: a petition signature reached a second window in about 0.6 s, a second signature was reported as already signed, a dossier survived refresh, the demo reel played at 60 fps and no page scrolled sideways at 360 px. Outstanding: the manual upload check needs Cloudinary credentials (see T05). Upload progress is covered only by tests with a fake XMLHttpRequest; the page shows the API's 503 message until the provider is configured.
- Objective: Build the feed, stories, dossiers, composer, Reels, petition UI and telemetry HUD.
- Files: apps/web evidence features
- Prerequisites: T05, T06, T07, authorized demo media
- Acceptance: /dossier/:id survives refresh; upload shows real progress; demo content and badges are clearly labelled; loading, error and retry states work.
- Verify: npm test; npm run build; manual upload and playback check
- Commit: feat(evidence): add media hub and dossiers

## T09. Crisis and streak dashboard (Track B)
- Status: Completed
- Notes: Typecheck, lint and build pass; npm test passes 155 tests. Results and tables are written only by the owner's scripts (npm run seed, npm run matchday); signed-in users can add reactions. Checked in two separate Chrome sessions against the live API, local MongoDB replica set, Firebase and Pusher: a loss, a correction and a win changed streak and rank in both windows, a repeated update wrote nothing, a reaction arrived in 0.9 s, and a burst of 25 reactions arrived complete. The second window sent no snapshot request during these updates and one after reconnecting.
- Objective: Show streak, results, standings, rank movement and live fan reactions.
- Files: apps/web dashboard, apps/api match and reaction modules, seed script
- Prerequisites: T06, T07
- Acceptance: Demo data is labelled; only authorized users mutate; events are deduplicated and reconciled after reconnect without per-event full refetch.
- Verify: npm test; two-browser live update check
- Commit: feat(dashboard): add live streak and standings views

## T10. Browser WebMCP
- Status: Completed
- Notes: Typecheck, lint, npm test (163 tests) and build pass. API checked against the Chrome documentation and Chrome 159 started with the WebMCP feature on: getTools() lists four tools with their annotations; executeTool() ran both read-only tools, and deny, Escape and a cancelled call sent no request. Approved calls published a reaction and a signature through the live API, and an approved call with a forged token was refused with 401. requestUserInteraction is not in the current specification or in Chrome 159, so consent uses the page's own dialog, which runs through that method if a browser offers it. WebMCP needs the origin trial or chrome://flags/#enable-webmcp-testing.
- Objective: Register typed browser tools with user consent and publish llms.txt.
- Files: apps/web WebMCP module, apps/web/public/llms.txt
- Prerequisites: T08, T09, a verified WebMCP-capable browser
- Acceptance: Current API is verified; approve and deny paths are tested; server authorization still applies; support limits are documented.
- Verify: npm test; real browser tool discovery and consent check
- Commit: feat(webmcp): expose consent-gated browser tools

## T11. External MCP audit server
- Status: Completed
- Notes: Reuses the Homework 2 server (MCP SDK 2.6). Typecheck, lint and build pass; npm test passes 237 tests with 1 skipped, because this Windows account cannot create file symlinks. The audit now waits for client-rendered pages. A real STDIO client scanned this project (158 files, three findings, all invented credentials in test files) and audited /, /reels, /matchday and one dossier of the running app with 0 violations. A foreign origin, a path outside the project and a patch without an approval host were refused. The CI workflow installs Chromium for these tests and now watches its own file name; it has not run on GitHub yet.
- Objective: Reuse or implement the HW2 v2 server with scan_env_secrets, audit_wcag_route and propose_a11y_patch.
- Files: packages/mcp-audit-server
- Prerequisites: T02, T07
- Acceptance: Zod input and output, text and structuredContent; path and route allowlists; redaction, timeouts and cleanup.
- Verify: npm test; real STDIO client smoke check
- Commit: feat(mcp): add bounded audit server

## T12. Bounded agent with patch approval
- Status: Blocked
- Notes: Code complete, based on the Homework 2 agent (AI SDK 7: ToolLoopAgent, isStepCount(15) and one budget across approvals). Typecheck, lint and build pass; npm test passes 268 tests with 1 skipped. They use a mocked model with the real MCP server and browser, and cover approval of the exact diff, denial, forged, stale, replayed and changed patches, direct MCP calls and the 15-step limit. A scripted-model run against the running app finished with no change needed, and the demo run denied every patch without an interactive terminal. Outstanding: one real model run needs GEMINI_API_KEY and GEMINI_MODEL in packages/audit-agent/.env; then run npm run agent:smoke.
- Objective: Connect the MCP tools to a ToolLoopAgent with a 15-step limit and a trusted approval CLI.
- Files: packages/audit-agent
- Prerequisites: T11, an authorized model provider for the real run
- Acceptance: Approval binds path, patch and source revision; denied, stale, replayed or changed proposals cannot write, including direct MCP calls.
- Verify: npm test with a mocked model; one real model run
- Commit: feat(agent): add approval-gated audit loop

## T13. Observability and Web Vitals
- Status: Blocked
- Notes: Code complete with Sentry React 11. Typecheck, lint and build pass; npm test passes 271 tests with 1 skipped. In Chrome with a fake DSN and an intercepted ingest address: LCP (1028 ms), INP (144 ms) and CLS (0.079, no unit) were each sent once, a thrown test error was sent once, no request carried trace headers, and the payloads contained no email, password, ID token, API key, URL query or draft text. Outstanding: a real test event needs VITE_SENTRY_DSN of an authorized Sentry project.
- Objective: Add the Sentry error boundary, tracing and LCP, INP and CLS capture.
- Files: apps/web observability module, .env.example
- Prerequisites: T08, T09, an authorized Sentry DSN
- Acceptance: No tokens or private data are sent; trace targets are restricted; metrics are not duplicated.
- Verify: npm test; real Sentry test event
- Commit: feat(observability): add Sentry and Web Vitals

## T14. End-to-end, accessibility and performance hardening
- Status: Blocked
- Notes: Code complete. Typecheck, lint and build pass; npm test passes 272 tests with 1 skipped; npm run test:e2e passes 26 tests in installed Chrome and with the Playwright Chromium build that CI uses. They run the production build, the real API and Change Stream on a temporary MongoDB; Firebase, Cloudinary, Pusher and Sentry are replaced. They cover both storylines, 401 and 403, WebMCP consent, the audit agent, axe checks in two themes on five routes, keyboard traps, 320 px width, 44 px targets and a burst of 60 reactions. Fixed after measuring: two regions with one name, layout shift on / (0.517 to 0.001) and uncompressed responses. Local Lighthouse 13 (mobile): accessibility 100 on /, /reels, /matchday and one dossier, performance 95 to 100. Correction: the run just before the first commit of this task had 2 failed petition tests. The API tests exceeded the default 5 s limit on a busy machine, and the same investigation found that the petition count could briefly rise by 2. Both are fixed; the full suite then passed 5 of 5 runs under CPU load. Outstanding: the GitHub Actions run needs an authorized push.
- Objective: Add Playwright flows and fix measured accessibility and performance problems.
- Files: tests/e2e, CI workflow, affected UI files
- Prerequisites: T10, T12, T13
- Acceptance: Critical flows pass headlessly; no keyboard traps; update bursts are tested; CI passes after an authorized push.
- Verify: npm run test:e2e; npm run build; GitHub Actions run
- Commit: test(lab6): cover critical and accessibility flows

## T15. Deployment and final evidence
- Status: Blocked
- Notes: Prepared: a Render Blueprint (render.yaml, valid against Render's published schema) and the README with architecture, setup, deployment steps, verification table and limitations. Typecheck, lint and build pass; npm test passes 272 tests with 1 skipped and npm run test:e2e passes 26 tests. The Blueprint's start command was run on Windows with a temporary database: health, page reload on /matchday and a dossier, 404 for a missing file and 401 without a token are correct. A run in a Linux container was not possible because the local Docker disk was full. Outstanding: a live URL needs approved hosting, a MongoDB Atlas database, Cloudinary credentials and an authorized push; then run the live checklist in the README and Lighthouse on the deployed pages.
- Objective: Deploy, verify real integrations and complete the documentation.
- Files: deployment configs, README.md, AGENTS.md, AI_FAILURE_AUDIT.md, TASK_DECOMPOSITION.md
- Prerequisites: T14, approved hosting providers
- Acceptance: Live URL works with route refresh, signed media and realtime; Lighthouse accessibility >= 95 is measured; limitations are recorded.
- Verify: live smoke checklist; Lighthouse on the deployed pages
- Commit: docs(lab6): record deployment and verification