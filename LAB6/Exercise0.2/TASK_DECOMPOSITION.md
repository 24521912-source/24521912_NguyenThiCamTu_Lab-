
# Task Decomposition — Lab 6, Exercise 0.2

## Project Overview

This exercise builds a small social feed that demonstrates native browser FormData, stable React keys, accessible controls, and Pusher delta synchronization.

The implementation will reuse suitable development tooling from Exercise 0.1 without modifying that exercise.

## Progress Tracker

| Task | Description | Status |
| --- | --- | --- |
| T01 | Repository Governance and Task Planning | In Progress |
| T02 | React and TypeScript Foundation | Pending |
| T03 | Post Schema and Feed State | Pending |
| T04 | Accessible Feed and Stable Keys | Pending |
| T05 | Native FormData Submission | Pending |
| T06 | Pusher Delta Feed Synchronization | Pending |
| T07 | Integration and Automated Testing | Pending |
| T08 | Final Verification and Documentation | Pending |

---

## T01 — Repository Governance and Task Planning

### Objective

Establish project rules, task boundaries, repository instructions, and the failure audit workflow before implementation.

### Prerequisites

- Existing Git repository.
- Available Node.js and npm installations.

### Affected Files

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- AGENTS.md
- ../../AGENTS.md

### Acceptance Criteria

- Project requirements are documented.
- Tasks have clear acceptance criteria and verification steps.
- The failure audit is initialized without fabricated incidents.
- Existing exercises remain unchanged.
- Repository instructions are available at both scopes.

### Verification

- git status -sb
- git diff --cached --check
- Review all staged files.

### Commit

docs(lab6-ex02): establish project governance and task plan

---

## T02 — React and TypeScript Foundation

### Objective

Prepare an independent React 19 application with Vite, strict TypeScript, and testing tools.

### Prerequisites

- T01 completed.

### Affected Files

- package.json
- package-lock.json
- index.html
- tsconfig*.json
- vite.config.ts
- eslint.config.js
- playwright.config.ts
- .gitignore
- .env.example
- src/main.tsx
- src/App.tsx
- src/index.css
- src/vite-env.d.ts
- tests/

### Acceptance Criteria

- React mounts through createRoot with StrictMode.
- The root container is checked before mounting.
- TypeScript strict mode is enabled.
- Development and verification scripts are configured.
- Local environment files and generated artifacts are ignored.
- The application runs independently from Exercise 0.1.

### Verification

- npm run typecheck
- npm run lint
- npm test
- npm run build
- npm run dev

### Commit

chore(lab6-ex02): initialize react typescript foundation

---

## T03 — Post Schema and Feed State

### Objective

Define the post contract and implement reliable feed state management.

### Prerequisites

- T02 completed.

### Affected Paths

- src/features/feed/
- src/services/
- tests/

### Acceptance Criteria

- PostSchema validates untrusted data with Zod.
- The post contract includes _id, authorUid, username, caption, mediaUrl, and createdAt.
- Valid posts can be inserted into the feed.
- Duplicate IDs are ignored.
- Invalid data does not corrupt the feed.
- Initial loading preserves accepted incoming posts.
- Mock data is clearly distinguished from a real API.

### Verification

- npm test
- npm run typecheck
- npm run lint

### Commit

feat(lab6-ex02): implement validated post schema and feed state

---

## T04 — Accessible Feed and Stable Keys

### Objective

Render the feed using stable React keys and semantic, accessible controls.

### Prerequisites

- T03 completed.

### Affected Paths

- src/features/feed/
- src/components/
- src/App.tsx
- src/index.css
- tests/

### Acceptance Criteria

- Posts use key={post._id}.
- Array indexes and random values are not used as keys.
- Interactive post options use native buttons.
- Controls have accessible names and keyboard support.
- Loading, empty, and error states are available.
- No debugging expressions are present in JSX.
- No React missing-key warnings appear.

### Verification

- npm test
- npm run lint
- npm run typecheck
- Manual browser verification.

### Commit

feat(lab6-ex02): render accessible feed with stable post keys

---

## T05 — Native FormData Submission

### Objective

Implement a semantic post submission form using native browser FormData.

### Prerequisites

- T04 completed.

### Affected Paths

- src/features/upload/
- src/services/
- src/App.tsx
- tests/

### Acceptance Criteria

- Native browser FormData is used.
- No Node-only form-data dependency is required.
- The multipart Content-Type header is not manually assigned.
- Payload variables are correctly declared and referenced.
- Caption and file inputs are validated.
- Pending submissions cannot be duplicated.
- HTTP and network errors are handled.
- Successful responses are validated and merged into the feed.
- The submission endpoint or mock contract is documented.

### Verification

- npm test
- npm run typecheck
- npm run lint
- Manual submission verification.

### Commit

feat(lab6-ex02): implement native formdata post submission

---

## T06 — Pusher Delta Feed Synchronization

### Objective

Synchronize incoming post events without refetching the entire collection.

### Prerequisites

- T05 completed.

### Affected Paths

- src/features/feed/
- src/services/
- src/config/
- src/vite-env.d.ts
- .env.example
- package.json
- package-lock.json
- tests/

### Acceptance Criteria

- A real Pusher integration path is available.
- The posts channel and inserted event are supported.
- Incoming payloads are validated before updating state.
- Functional state updates prevent stale closure problems.
- Duplicate post IDs are ignored.
- Incoming events do not trigger full collection refetches.
- Initial loading and submission races preserve accepted posts.
- Effect cleanup unbinds listeners, unsubscribes, and disconnects the owned instance.
- StrictMode does not leave duplicate active subscriptions.
- Mock and live configurations are clearly distinguished.

### Verification

- npm test
- npm run typecheck
- npm run lint
- Manual mock event verification.
- Separate live smoke test if configuration is available.

### Commit

feat(lab6-ex02): synchronize feed using validated pusher deltas

---

## T07 — Integration and Automated Testing

### Objective

Verify the complete feed, submission, and event synchronization workflow.

### Prerequisites

- T06 completed.

### Affected Paths

- tests/
- playwright.config.ts
- Relevant source files.
- Scoped CI configuration, if required.

### Acceptance Criteria

- FormData request fields and files are tested.
- Invalid submissions and network failures are tested.
- Rapid, malformed, and duplicate events are tested.
- Initial-load and submission races are tested.
- Receiving events does not refetch the feed.
- Subscription cleanup is tested under StrictMode.
- Playwright covers submission, accessibility, and feed updates.
- Automated tests use deterministic fixtures.

### Verification

- npm test
- npm run test:e2e
- npm run typecheck
- npm run lint
- npm run build

### Commit

test(lab6-ex02): verify submission and delta synchronization flows

---

## T08 — Final Verification and Documentation

### Objective

Complete project documentation and verify all exercise requirements.

### Prerequisites

- T07 completed.

### Affected Files

- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, only if genuine entries exist.

### Acceptance Criteria

- README includes setup, configuration, and verification commands.
- FormData and Pusher behavior are documented.
- Mock and live integration limitations are stated accurately.
- All exercise requirements are reviewed.
- All required verification commands pass.
- Task statuses reflect actual completion.
- The audit contains only genuine incidents.
- No secrets or generated artifacts are committed.

### Verification

- npm run typecheck
- npm run lint
- npm test
- npm run test:e2e
- npm run build
- git status -sb

### Commit

docs(lab6-ex02): finalize verification and project documentation

---

## Definition of Done

The exercise is complete when all eight tasks are finished, relevant tests pass, the implementation satisfies the documented requirements, and each task has its own meaningful Git commit.
