
# Task Decomposition — Lab 6, Exercise 3.2

## Objective

Practice job-winning web development skills through reproducible
security, debugging, state management, and MCP contract exercises.

Prepare for the three-minute live defense using verified technical
examples and meaningful Git commits.

## Starting State

- Node.js: v24.14.0
- npm: 11.9.0
- Existing Git repository
- Existing Project_rules.md
- No application scaffold in the exercise directory
- Previous exercises must remain unchanged

## Task Tracker

| ID | Task | Status |
|---|---|---|
| T01 | Initialize project and verification tools | DONE |
| T02 | Challenge A: Secure media uploads | DONE |
| T03 | Challenge B: Optimistic update race conditions | DONE |
| T04 | Challenge C: MCP output contract | DONE |
| T05 | Challenge D: HTTP error handling | TODO |
| T06 | Challenge D: Effect lifecycle and stale closures | TODO |
| T07 | Challenge D: Runtime request validation | TODO |
| T08 | Final verification and live defense preparation | TODO |

## T01 — Initialize Project

### Goal

Create a lightweight TypeScript and React testing environment.

### Prerequisites

- Node.js and npm available
- Existing Git repository

### Files

- package.json
- package-lock.json
- tsconfig.json
- eslint.config.js
- vitest.config.ts
- .gitignore
- AI_FAILURE_AUDIT.md
- Project_rules.md
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- TypeScript strict mode is enabled.
- React 19 is available for state and lifecycle exercises.
- Vitest and React Testing Library are configured.
- ESLint is configured.
- Dependencies are recorded in the lockfile.
- The audit starts without fabricated incidents.

### Verification

- npm run typecheck
- npm run lint
- npm run test

### Commit

chore(lab6-ex32): initialize interview practice workspace

## T02 — Challenge A: Secure Media Uploads

### Goal

Implement bounded multipart uploads and validate image signatures
before accepting uploaded content.

### Prerequisites

- T01 completed
- Multer version and security advisories reviewed

### Files

- src/challenge-a/upload.ts
- tests/challenge-a/upload.test.ts
- package.json
- package-lock.json

### Acceptance Criteria

- Multipart upload size is limited.
- Unexpected file types are rejected.
- Binary signatures are inspected after ingestion.
- Spoofed image content is rejected.
- Oversized uploads are rejected.
- Invalid files are not persisted.
- Tests use harmless synthetic fixtures.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-a

### Commit

feat(lab6-ex32): validate bounded media uploads

## T03 — Challenge B: Optimistic Update Race Conditions

### Goal

Reproduce duplicate events and prevent lost updates using
functional React state updates.

### Prerequisites

- T01 completed

### Files

- src/challenge-b/reel.types.ts
- src/challenge-b/useReels.ts
- tests/challenge-b/useReels.test.tsx

### Acceptance Criteria

- Optimistic updates are supported.
- Incoming events are deduplicated by _id.
- Functional state updates prevent stale state overwrites.
- Repeated and reordered events are tested.
- Local event fixtures are clearly identified.
- No live Pusher connection is required.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-b

### Commit

fix(lab6-ex32): prevent duplicate optimistic event updates

## T04 — Challenge C: MCP Output Contract

### Goal

Validate structured MCP tool responses and maintain a clean
JSON-RPC output contract.

### Prerequisites

- T01 completed

### Files

- src/challenge-c/outputContract.ts
- src/challenge-c/protocol.ts
- tests/challenge-c/outputContract.test.ts
- tests/challenge-c/protocol.test.ts

### Acceptance Criteria

- The tool declares an output schema.
- Successful structured content matches the declared schema.
- Invalid structured responses are detected.
- Recoverable errors remain distinguishable from success.
- Diagnostic messages do not pollute JSON-RPC stdout.
- The implementation is clearly identified as a local contract fixture.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-c

### Commit

feat(lab6-ex32): enforce structured MCP output contracts

## T05 — Challenge D: HTTP Error Handling

### Goal

Identify and correct missing response.ok checks in fetch requests.

### Prerequisites

- T01 completed

### Files

- src/challenge-d/httpClient.ts
- tests/challenge-d/httpClient.test.ts

### Acceptance Criteria

- Successful responses are handled correctly.
- HTTP 400 and 500 responses are rejected.
- Network failures are handled.
- HTTP errors are not silently converted into successful results.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-d/httpClient.test.ts

### Commit

fix(lab6-ex32): enforce HTTP response status checks

## T06 — Challenge D: Effect Lifecycle and Stale Closures

### Goal

Identify stale closure and subscription lifecycle defects
in React components.

### Prerequisites

- T01 completed

### Files

- src/challenge-d/eventSource.ts
- src/challenge-d/useEventCounter.ts
- tests/challenge-d/useEventCounter.test.tsx

### Acceptance Criteria

- Functional updates prevent stale state.
- Subscriptions do not multiply during rerenders.
- Event listeners are removed during cleanup.
- React StrictMode behavior is considered.
- Repeated events and component unmounts are tested.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-d/useEventCounter.test.tsx

### Commit

fix(lab6-ex32): prevent stale closures and subscription leaks

## T07 — Challenge D: Runtime Request Validation

### Goal

Validate untrusted request bodies before processing them.

### Prerequisites

- T01 completed

### Files

- src/challenge-d/requestValidation.ts
- tests/challenge-d/requestValidation.test.ts

### Acceptance Criteria

- Request bodies are treated as unknown input.
- Runtime validation uses Zod.
- Valid request bodies are accepted.
- Invalid types and missing required fields are rejected.
- Validation failures return an appropriate HTTP error.
- Invalid input does not reach business logic.

### Verification

- npm run typecheck
- npm run lint
- npm run test -- tests/challenge-d/requestValidation.test.ts

### Commit

feat(lab6-ex32): validate untrusted request bodies

## T08 — Final Verification and Live Defense Preparation

### Goal

Complete technical verification and prepare the interview
and live defense study materials.

### Prerequisites

- T01 through T07 completed

### Files

- README.md
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- All configured verification commands pass.
- README explains the six job-winning skill categories.
- README documents all four interview challenges.
- README includes reproducible verification commands.
- README includes a 90-second code review practice exercise.
- README includes a three-minute live defense outline.
- Mocked services and unverified live integrations are disclosed.
- Actual verification results are recorded.
- Oral defense performance is not fabricated.
- Existing audit entries are preserved.

### Six Skill Categories

1. Strict typing and runtime validation
2. Modern React, Vite, and server/client architecture
3. Backend engineering and security
4. CI/CD, testing, and observability
5. AI-assisted engineering and manual verification
6. MCP tooling and accessibility

### Live Defense Structure

- Minute 1: Unaided security analysis
- Minute 2: Assisted debugging and manual verification
- Minute 3: Git history and architectural decisions

### Verification

- npm run typecheck
- npm run lint
- npm run test
- git diff --check
- git status -sb
- git log -8 --oneline

### Commit

docs(lab6-ex32): finalize interview exercises and defense guide

## Definition of Done

- All runnable challenges have regression tests.
- Each completed task has a separate Git commit.
- Task statuses reflect actual completion.
- Previous exercises remain unchanged.
- No credentials or generated dependencies are committed.
- The AI failure audit contains only genuine incidents.
- Student-performed oral practice is recorded separately
  from automated verification.
