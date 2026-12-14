# Task Decomposition — Lab 6, Exercise 3.1

## Project Overview

This exercise demonstrates repository-level engineering rules
and automated verification gates using a small React application.

The project reuses the compatible development toolchain from
Exercise 0.2 without modifying the original exercise.

## Environment

- Operating system: Windows
- Editor: Visual Studio Code
- Shell: PowerShell
- Node.js: 24.14.0
- npm: 11.9.0
- Git branch: main
- Project directory: LAB6/Exercise3.1
- CI platform: GitHub Actions

## Technical Scope

- React 19
- Vite
- Strict TypeScript
- ESLint
- Vitest
- Playwright
- GitHub Actions
- Reproducible dependency installation
- Regression verification

The application must work without external service credentials.

## Task Progress

| ID | Task | Status |
| --- | --- | --- |
| T01 | Initialize project documentation | Completed |
| T02 | Initialize React and strict TypeScript | Completed |
| T03 | Configure ESLint verification gate | Completed |
| T04 | Implement Vitest unit and regression tests | Completed |
| T05 | Implement Playwright E2E tests | Completed |
| T06 | Configure GitHub Actions CI gates | Completed |
| T07 | Demonstrate regression failure and recovery | Completed |
| T08 | Final verification and documentation | Completed |

## T01 — Initialize Project Documentation

### Goal

Establish the project scope, engineering rules and task plan.

### Prerequisites

- Existing Git repository
- Existing Project_rules.md
- Node.js and npm installed

### Affected Files

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

### Acceptance Criteria

- Project rules are preserved.
- The task plan covers all required verification gates.
- The failure audit is initialized without fabricated incidents.
- Existing exercises remain unchanged.

### Verification

- Get-ChildItem -File -Name
- git diff --check
- git status -sb

### Commit

docs(lab6-ex31): initialize project documentation

## T02 — Initialize React and Strict TypeScript

### Goal

Create an independent React application using the compatible
toolchain from Exercise 0.2.

### Prerequisites

- T01 completed

### Affected Files

- package.json
- package-lock.json
- .gitignore
- index.html
- tsconfig.json
- tsconfig.app.json
- tsconfig.node.json
- vite.config.ts
- src/

### Acceptance Criteria

- Dependencies can be installed using npm ci.
- React uses createRoot.
- TypeScript strict mode is enabled.
- Type checking uses --noEmit.
- The application has a meaningful interactive feature.
- No external service credentials are required.
- The production build succeeds.

### Verification

- npm ci
- npm run typecheck
- npm run build

### Commit

chore(lab6-ex31): initialize strict typescript react application

## T03 — Configure ESLint Verification Gate

### Goal

Establish consistent source-code quality checks.

### Prerequisites

- T02 completed

### Affected Files

- eslint.config.js
- package.json
- package-lock.json

### Acceptance Criteria

- ESLint checks actual application source files.
- TypeScript and React Hooks rules are enabled.
- Generated files and dependencies are excluded.
- Lint violations cause a non-zero exit code.
- No blanket suppression is introduced.

### Verification

- npm run lint
- npm run typecheck

### Commit

chore(lab6-ex31): configure eslint verification gate

## T04 — Implement Vitest Unit and Regression Tests

### Goal

Verify application behavior using automated unit tests
and meaningful regression cases.

### Prerequisites

- T03 completed

### Affected Files

- vite.config.ts
- src/
- tests/unit/
- tests/setup.ts
- package.json

### Acceptance Criteria

- Vitest runs non-interactively.
- Business logic is covered by unit tests.
- Edge cases and invalid inputs are tested.
- Representative component behavior is tested.
- Regression tests verify meaningful behavior.
- No empty test suites or blanket skips are permitted.

### Verification

- npm run test
- npm run lint
- npm run typecheck

### Commit

test(lab6-ex31): add unit and regression verification

## T05 — Implement Playwright E2E Tests

### Goal

Verify representative user interactions in a real browser.

### Prerequisites

- T04 completed

### Affected Files

- playwright.config.ts
- tests/e2e/
- package.json
- .gitignore

### Acceptance Criteria

- Chromium runs in headless mode.
- Playwright starts a deterministic local web server.
- Tests interact with accessible user interface controls.
- Tests verify visible application behavior.
- Tests require no external service credentials.
- Generated browser reports are not committed.

### Verification

- npx playwright install chromium
- npm run test:e2e
- npm run test

### Commit

test(lab6-ex31): add headless playwright verification

## T06 — Configure GitHub Actions CI Gates

### Goal

Automatically verify Exercise 3.1 on relevant pushes
and pull requests.

### Prerequisites

- T05 completed

### Affected Files

- ../../.github/workflows/lab6-ex31-ci.yml
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- The workflow is located at the Git repository root.
- Push and pull request triggers are configured.
- Path filters limit the workflow to Exercise 3.1.
- Repository permissions are read-only.
- Node.js and npm dependency installation are reproducible.
- npm ci uses the exercise lockfile.
- Playwright browser dependencies are installed.
- All four required verification gates are executed.
- Failed checks fail their corresponding CI jobs.
- Job timeouts are configured.
- The workflow YAML is validated.
- Existing exercises and workflows remain unchanged.

### Required Gates

1. Strict TypeScript
2. ESLint
3. Vitest
4. Playwright E2E

### Additional Gate

- Production build

### Verification

- npm ci
- npm run typecheck
- npm run lint
- npm run test
- npm run test:e2e
- npm run build
- Validate the workflow YAML and path configuration.

### Commit

ci(lab6-ex31): configure automated verification gates

## T07 — Demonstrate Regression Failure and Recovery

### Goal

Demonstrate that verification gates detect a real defect.

### Prerequisites

- T06 completed

### Affected Files

- Relevant application source
- Relevant regression tests
- TASK_DECOMPOSITION.md

### Acceptance Criteria

- A meaningful regression test exists.
- A temporary local defect causes the test to fail.
- The original correct behavior is restored.
- The regression test passes after recovery.
- Intentionally broken code is not committed or pushed.
- Actual verification results are documented.
- Demonstration defects are not recorded as AI failures.

### Verification

- Run the selected regression test with the temporary defect.
- Restore the correct implementation.
- npm run test
- npm run typecheck
- npm run lint
- npm run test:e2e

### Results (2026-12-14, local)

- Temporary defect, not committed: `countRemaining` in `src/tasks.ts`
  returned `tasks.length` instead of counting unfinished tasks.
- `npx vitest run`: exit code 1, 2 failed / 12 passed.
  `counts only unfinished tasks` failed with
  `AssertionError: expected 2 to be 1`, and
  `completes and removes tasks` failed on the status text.
- `npx playwright test`: 1 failed / 1 passed. The main flow expected
  `1 task remaining` and received `2 tasks remaining`.
- Restored with `git checkout -- src/tasks.ts`.
- After recovery: Vitest 14/14 passed, Playwright 2/2 passed,
  typecheck and lint exited with code 0.
- This planted defect is a demonstration, not an AI failure.

### Commit

test(lab6-ex31): verify regression failure and recovery

## T08 — Final Verification and Documentation

### Goal

Complete the exercise and document its verification process.

### Prerequisites

- T07 completed

### Affected Files

- README.md
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, only if genuine incidents occurred

### Acceptance Criteria

- All four local verification gates pass.
- The production build succeeds.
- Setup and verification commands are documented.
- CI job names and required status checks are documented.
- Local and remote CI results are distinguished.
- Regression evidence reflects actual test results.
- Any limitations are documented.
- No credentials or generated artifacts are committed.
- All completed tasks have corresponding commits.

### Verification

- npm ci
- npm run typecheck
- npm run lint
- npm run test
- npm run test:e2e
- npm run build
- git diff --check
- git status -sb

### Commit

docs(lab6-ex31): finalize verification and documentation

## Definition of Done

- [x] Strict TypeScript gate passes.
- [x] ESLint gate passes.
- [x] Vitest gate passes.
- [x] Playwright headless E2E gate passes.
- [x] Production build succeeds.
- [x] GitHub Actions workflow is configured and validated.
- [x] Regression failure and recovery are verified.
- [x] Project documentation is complete.
- [x] Every completed task has a separate commit.
- [x] Existing exercises remain unchanged.

## Remote CI Status

Not run. Nothing was pushed as part of this exercise.

Local verification does not establish remote CI success.
Remote results must be recorded only after an actual workflow run.
