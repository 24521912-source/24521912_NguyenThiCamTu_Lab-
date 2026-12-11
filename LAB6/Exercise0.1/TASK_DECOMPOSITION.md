# Task Decomposition — Lab 6, Exercise 0.1

## Project Overview

Exercise: React 19 createRoot, TS Strict & Auth Hygiene

The goal is to build a small authentication application using
React 19, strict TypeScript, Zod, and the modular Firebase SDK.

The application supports sign-in, registration, sign-out,
and authentication status through accessible native dialogs.

## Scope

- React 19 with createRoot and StrictMode.
- TypeScript strict mode.
- Typed authentication interfaces and Zod validation.
- Firebase modular authentication.
- Stable authentication subscriptions with cleanup.
- Accessible forms and native dialogs.
- Environment-based Firebase configuration.
- Unit, integration, and end-to-end testing.
- Atomic commits and an honest AI failure audit.

Other exercises, backend services, media features, and
the full Lab 6 capstone are outside the scope.

## Initial Environment

- Operating system: Windows
- Editor: Visual Studio Code
- Shell: PowerShell
- Node.js: v24.14.0
- npm: 11.9.0
- Git branch: main
- Existing Git repository: Yes
- Existing source code: None
- Existing project rules: Yes

Dependency versions will be verified before installation.

---

## T01 — Project Governance and Task Planning

Status: In Progress

### Objective

Establish the project rules, development plan, and audit
structure before implementing application features.

### Prerequisites

- Existing Git repository.
- Verified Node.js and npm environment.
- Exercise requirements and project rules.

### Files

- Project_rules.md
- TASK_DECOMPOSITION.md
- AGENTS.md
- AI_FAILURE_AUDIT.md

### Acceptance Criteria

- Existing project rules are preserved.
- The task plan covers all exercise requirements.
- Exercise-specific agent instructions are available.
- The AI failure audit is initialized without fabricated entries.
- Other exercises and existing Git history remain unchanged.

### Verification

- Get-ChildItem -Name
- git status --short -- .
- git diff --check -- .
- Review the four documentation files.

### Commit

docs(lab6-ex01): establish project governance and task plan

---

## T02 — React 19 and TypeScript Foundation

Status: DONE

### Objective

Create a minimal React 19 application with strict TypeScript
and a reproducible development environment.

### Prerequisites

- T01 completed.
- Compatible dependency versions verified.

### Files

- package.json
- package-lock.json
- index.html
- .gitignore
- vite.config.ts
- tsconfig.json
- tsconfig.app.json
- tsconfig.node.json
- eslint.config.js
- src/main.tsx
- src/App.tsx
- src/index.css
- src/vite-env.d.ts
- tests/setup.ts
- tests/App.test.tsx

### Acceptance Criteria

- React 19 and React DOM 19 are installed.
- The application mounts using createRoot.
- StrictMode remains enabled.
- TypeScript strict mode is enabled.
- Lint, typecheck, Vitest, and build scripts are configured.
- A basic rendering test passes.
- The application runs locally.
- Existing project documentation is preserved.

### Verification

- npm ls react react-dom
- npm run typecheck
- npm run lint
- npm run test
- npm run build
- npm run dev

### Commit

feat(lab6-ex01): initialize strict React 19 foundation

---

## T03 — Firebase Configuration and Zod Validation

Status: Completed

### Objective

Introduce secure client configuration, typed authentication
contracts, runtime validation, and modular Firebase operations.

### Prerequisites

- T02 completed.
- Compatible Firebase and Zod versions verified.

### Files

- package.json
- package-lock.json
- .gitignore
- .env.example
- src/vite-env.d.ts
- src/config/firebase.ts
- src/auth/auth.types.ts
- src/auth/auth.schemas.ts
- src/auth/auth.service.ts
- tests/auth.schemas.test.ts
- tests/auth.service.test.ts
- tests/firebase.test.ts

### Acceptance Criteria

- Firebase v10 or newer uses modular imports.
- Firebase initialization avoids duplicate app instances.
- Firebase configuration is read from VITE_* variables.
- Missing configuration produces a clear error.
- Actual environment files are ignored by Git.
- No private credentials are included in the client.
- Login and registration have typed Zod schemas.
- Valid and invalid payloads are tested.
- Invalid credentials do not trigger Firebase requests.
- Auth operations can be verified using Firebase mocks.

### Verification

- npm ls firebase zod
- npm run typecheck
- npm run lint
- npm run test
- npm run build

### Commit

feat(lab6-ex01): add modular Firebase auth and Zod validation

---

## T04 — Authentication Lifecycle and Subscription Hygiene

Status: Completed

### Objective

Implement authentication state management without repeated
subscriptions caused by form input or user state changes.

### Prerequisites

- T03 completed.

### Files

- src/auth/auth.types.ts
- src/auth/auth.service.ts
- src/auth/useAuth.ts
- tests/useAuth.test.tsx

### Acceptance Criteria

- The authentication instance remains stable.
- The listener is registered in a dedicated effect.
- Form fields and auth user state are not effect dependencies.
- The unsubscribe function is returned during cleanup.
- Initial loading is distinct from signed-out state.
- Authentication listener errors are handled.
- State changes do not restart the listener.
- StrictMode setup and cleanup behavior is correctly tested.
- Unmounting leaves no active authentication subscription.

### Verification

- npm run typecheck
- npm run lint
- npm run test
- npm run build

### Commit

feat(lab6-ex01): implement stable authentication lifecycle

---

## T05 — Accessible Authentication UI

Status: Completed

### Objective

Implement accessible sign-in and registration dialogs,
authentication status, and sign-out functionality.

### Prerequisites

- T04 completed.

### Files

- src/App.tsx
- src/index.css
- src/components/AuthDialog.tsx
- src/components/AuthForm.tsx
- src/components/LoginForm.tsx
- src/components/RegisterForm.tsx
- src/components/AuthStatus.tsx
- tests/App.test.tsx
- tests/setup.ts
- tests/AuthDialog.test.tsx
- tests/LoginForm.test.tsx
- tests/RegisterForm.test.tsx

### Acceptance Criteria

- Sign-in and registration use native dialog elements.
- Dialogs have accessible names.
- Input IDs are generated with useId.
- Labels are associated with their inputs.
- Forms submit through onSubmit handlers.
- Validation errors are associated with relevant fields.
- Invalid forms do not call Firebase.
- Pending requests prevent duplicate submission.
- Authentication failures are displayed clearly.
- Signed-in users can sign out.
- No obsolete center elements or unlabelled inputs exist.
- The interface supports keyboard interaction and focus handling.

### Verification

- npm run typecheck
- npm run lint
- npm run test
- npm run build
- npm run dev

### Commit

feat(lab6-ex01): build accessible authentication dialogs

---

## T06 — Integration and Playwright Verification

Status: Pending

### Objective

Verify authentication behavior and accessibility through
deterministic integration and browser tests.

### Prerequisites

- T05 completed.
- Compatible Playwright dependencies verified.

### Files

- package.json
- package-lock.json
- .gitignore
- playwright.config.ts
- vite.config.ts
- tests/auth.integration.test.tsx
- tests/e2e/auth.spec.ts
- tests/e2e/support/auth.mock.ts

The browser test setup may be adjusted based on the
implemented authentication boundary.

### Acceptance Criteria

- Automated tests do not require real Firebase accounts.
- Valid and invalid login and registration are covered.
- Invalid input produces no authentication request.
- Typing does not create additional auth subscriptions.
- StrictMode subscription cleanup is verified.
- Login, registration, and logout transitions are covered.
- Pending and error states are tested.
- Dialog opening, closing, and Escape are tested.
- Keyboard submission and focus return are tested.
- Automated tests do not expose actual credentials.
- Test-only authentication behavior is excluded from
  the production application build.

### Verification

- npm run typecheck
- npm run lint
- npm run test
- npm run test:e2e
- npm run build

### Commit

test(lab6-ex01): verify authentication and accessibility flows

---

## T07 — Final Quality Checks and Documentation

Status: Pending

### Objective

Complete final verification, review the audit, and document
the application for local execution and submission.

### Prerequisites

- T06 completed.

### Files

- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- .github/workflows/lab6-ex01.yml (only if needed)

The audit remains student-authored. A scoped CI workflow
will be added only if required by the exercise.

### Acceptance Criteria

- TypeScript strict checking passes.
- ESLint passes.
- Vitest tests pass.
- Playwright tests pass.
- The production build succeeds.
- README explains installation and environment setup.
- README includes development and verification commands.
- README distinguishes mocked tests from live Firebase checks.
- The audit contains only genuine, student-authored incidents.
- No actual environment files or secrets are tracked.
- All exercise tasks are complete and committed locally.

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

docs(lab6-ex01): finalize verification and project documentation

---

## Definition of Done

Each task is complete only after its acceptance criteria
have been checked, its status has been updated, and its
changes have been committed.

The exercise is complete when all required functionality
and verification checks are satisfied.

Actual results and commit references must not be fabricated.
A mocked Firebase test does not establish live Firebase
connectivity.

The task plan may be adjusted when implementation reveals
a necessary change. Any adjustment must be documented.làm