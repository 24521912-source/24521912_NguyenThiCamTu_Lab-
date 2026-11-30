
# Task Decomposition — Lab 5, Exercise 2.1

## 1. Project Overview

**Exercise:** Killing the Slide 16 WebSocket Leak & Firebase v10+

**Goal:** Build a small real-time React messaging workspace that receives
Pusher events without unnecessary WebSocket reconnections and uses
modern Firebase Google authentication.

### Environment

- OS: Windows
- Editor: Visual Studio Code
- Shell: PowerShell
- Node.js: v24.14.0
- npm: 11.9.0
- Git branch: main
- Project directory: Lab5/Exercise2.1
- Initial state: Project_rules.md exists; no React application yet.

### Scope

- React 19 and Vite
- Pusher real-time message subscriptions
- Reusable useRealtimeRoom hook
- Firebase v10+ modular authentication
- Room switching and message rendering
- Automated tests and manual browser verification

### Out of Scope

- Express messaging backend
- MongoDB Change Streams
- Server-side Firebase token verification
- Persistent message sending
- Private channel authentication
- Production deployment

## 2. Technical Contracts

### Real-time Connection

- Hook path: src/hooks/useRealtimeRoom.js
- Channel: room-${roomId}
- Event: chat-message
- One connection owner for the active room.
- Never include messages in the connection effect dependencies.
- Use a stable dispatch or a compatible latest-callback pattern.
- Remove handlers, unsubscribe and disconnect during cleanup.
- Ignore events from inactive subscriptions.
- Maintain exactly one active Pusher WebSocket after settling.

### Message Payload

The proposed payload for this frontend exercise is:

- _id: unique string identifier
- roomId: string
- text: string
- sender: string

Use _id as the React key. Reject invalid messages and avoid
duplicating messages with the same identifier in the same room.

Keep messages separated by room. Switching rooms must not display
messages belonging to the previous room.

### Authentication

- Use the Firebase modular SDK.
- Initialize Firebase once.
- Use GoogleAuthProvider and signInWithPopup.
- Observe authentication state with onAuthStateChanged.
- Remove authentication listeners during cleanup.
- Support sign-out and meaningful error feedback.

### Configuration

- VITE_PUSHER_KEY
- VITE_PUSHER_CLUSTER
- VITE_FIREBASE_* public web configuration values

Keep local environment files out of Git. Never expose server-side
secrets through Vite environment variables.

## 3. Development Workflow

For each implementation task:

1. Define the expected behavior.
2. Write focused failing tests where applicable.
3. Implement the minimum required code.
4. Run the relevant tests.
5. Refactor if necessary.
6. Perform manual checks where applicable.
7. Update the task status.
8. Review and create an atomic Git commit.

Use only explicit file paths when staging changes.

Expected test results must not be recorded as actual results
until the tests have been executed locally.

## 4. Task Tracker

Allowed statuses: TODO, IN PROGRESS, BLOCKED, DONE.

| ID | Task | Status |
|----|------|--------|
| T00 | Inspect the development environment | DONE |
| T01 | Prepare project documentation | DONE |
| T02 | Initialize React and testing infrastructure | DONE |
| T03 | Configure dependencies and environment variables | DONE |
| T04 | Implement and test the real-time room hook | DONE |
| T05 | Implement and test Firebase authentication | DONE |
| T06 | Build the messaging workspace | DONE |
| T07 | Perform integration and regression testing | DONE |
| T08 | Verify live services and WebSocket lifecycle | DONE |
| T09 | Complete final review and defense preparation | TODO |

## 5. Task Details

### T00 — Inspect the Development Environment

Prerequisites: None.

Objective:
Identify the existing repository, tools and exercise directory.

Affected paths: None.

Acceptance criteria:
- Node.js and npm are available.
- The existing Git repository and branch are identified.
- The Exercise 2.1 directory is inspected.
- Unrelated working tree changes are identified.

Verification:
- Get-Location
- Get-ChildItem -Name
- git status -sb
- git log -5 --oneline
- git rev-parse --show-toplevel
- node -v
- npm -v

Result:
The exercise contains an existing Project_rules.md.
A new React application is required.
Uncommitted changes exist outside Exercise 2.1.

Commit: None. This is a read-only task.

### T01 — Prepare Project Documentation

Prerequisites: T00.

Objective:
Define the exercise scope, contracts and implementation plan.

Affected paths:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Acceptance criteria:
- Existing project rules are preserved.
- Task dependencies and verification requirements are documented.
- An empty audit file is available.
- No unrelated exercise files are staged.

Verification:
- Get-ChildItem -Name
- git diff --cached --check
- git diff --cached

Commit:
docs(ex2.1): define project rules and implementation plan

### T02 — Initialize React and Testing Infrastructure

Prerequisites: T01.

Objective:
Create a React 19 application with Vite and compatible test tooling.

Expected affected paths:
- package.json
- package-lock.json
- vite.config.js
- eslint.config.js
- index.html
- .gitignore
- src/
- TASK_DECOMPOSITION.md

Contract:
Preserve existing project documentation and Git history.

Acceptance criteria:
- The React application starts successfully.
- Vitest and React Testing Library are configured.
- A basic smoke test passes.
- Linting and production build succeed.

Edge cases:
- The exercise directory is not empty.
- Existing documentation must not be overwritten.
- Installed package versions must be compatible.

Verification:
- npm run dev
- npm run test -- --run
- npm run lint
- npm run build

Commit:
chore(ex2.1): initialize React and testing infrastructure

### T03 — Configure Dependencies and Environment Variables

Prerequisites: T02.

Objective:
Install Pusher and Firebase and prepare safe client configuration.

Expected affected paths:
- package.json
- package-lock.json
- .gitignore
- .env.example
- TASK_DECOMPOSITION.md

Contract:
Use Firebase v10 or later and read client configuration from Vite
environment variables.

Acceptance criteria:
- Pusher and Firebase dependencies are installed.
- The actual installed versions are verified.
- Environment variable placeholders are documented.
- Local .env files are ignored by Git.

Edge cases:
- Missing configuration values.
- Accidentally exposed server credentials.
- Environment changes requiring a Vite restart.

Verification:
- npm ls pusher-js firebase
- git check-ignore .env
- npm run build

Commit:
chore(ex2.1): configure realtime and authentication dependencies

### T04 — Implement and Test the Real-time Room Hook

Prerequisites: T03.

Objective:
Implement a reusable hook that manages the Pusher connection lifecycle.

Expected affected paths:
- src/hooks/useRealtimeRoom.js
- src/hooks/useRealtimeRoom.test.jsx
- TASK_DECOMPOSITION.md

Contract:
Subscribe to room-${roomId} and listen to chat-message.
Message updates must not create new connections.

Acceptance criteria:
- The correct channel and event are used.
- Incoming messages reach the latest callback.
- Callback changes do not trigger reconnection.
- Room changes clean up the previous subscription.
- Unmounting removes handlers and disconnects the client.
- Events from inactive subscriptions are ignored.
- Missing configuration and connection errors are handled.

Edge cases:
- Rapid room switching.
- Repeated component renders.
- React Strict Mode.
- Invalid room identifiers.
- Late events after cleanup.

Verification:
- npm run test -- --run src/hooks/useRealtimeRoom.test.jsx
- npm run lint

Commit:
feat(ex2.1): implement leak-free realtime room hook

### T05 — Implement and Test Firebase Authentication

Prerequisites: T03, T04.

Objective:
Provide Google authentication using the Firebase modular SDK.

Expected affected paths:
- src/lib/firebase.js
- src/hooks/useAuth.js
- src/hooks/useAuth.test.jsx
- TASK_DECOMPOSITION.md

Contract:
Use modular Firebase imports and clean up authentication listeners.

Acceptance criteria:
- Firebase initializes once.
- Google popup authentication is supported.
- Authentication state is observable.
- Sign-out is supported.
- Authentication errors are handled.
- Auth listeners are removed on unmount.

Edge cases:
- Missing Firebase configuration.
- Popup cancellation.
- Blocked popups.
- Authentication initialization failure.

Verification:
- npm run test -- --run src/hooks/useAuth.test.jsx
- npm run lint

Commit:
feat(ex2.1): implement modular Firebase authentication

### T06 — Build the Messaging Workspace

Prerequisites: T04, T05.

Objective:
Provide a simple and accessible real-time messaging interface.

Expected affected paths:
- src/App.jsx
- src/App.css
- src/index.css
- src/components/
- src/state/
- Associated component and state tests
- TASK_DECOMPOSITION.md

Contract:
Display messages for the active room using immutable state updates
and stable message identifiers.

Acceptance criteria:
- The user can switch rooms.
- Incoming messages appear in the correct room.
- Duplicate message identifiers are handled.
- Authentication status is visible.
- Google sign-in and sign-out controls are available.
- Connection and authentication errors are visible.
- Controls support keyboard navigation and visible focus.

Edge cases:
- Empty message lists.
- Duplicate messages.
- Invalid message payloads.
- Late messages from a previous room.
- Signed-out and loading states.

Verification:
- npm run test -- --run
- npm run lint
- npm run dev

Commit:
feat(ex2.1): build accessible realtime messaging workspace

### T07 — Perform Integration and Regression Testing

Prerequisites: T06.

Objective:
Verify that the messaging and authentication features work together.

Expected affected paths:
- src/App.test.jsx
- Additional focused test files where necessary
- TASK_DECOMPOSITION.md

Acceptance criteria:
- Multiple incoming messages do not trigger reconnections.
- Room switching removes old subscriptions.
- Strict Mode does not leave duplicate active handlers.
- Authentication changes update the interface.
- Existing unit tests continue to pass.
- Linting and production build succeed.

Edge cases:
- At least 21 simulated incoming messages.
- Repeated room switching.
- Component unmounting and remounting.
- Authentication failures.

Verification:
- npm run test -- --run
- npm run lint
- npm run build

Commit:
test(ex2.1): verify realtime lifecycle and authentication integration

### T08 — Verify Live Services and WebSocket Lifecycle

Prerequisites: T07 and access to Pusher and Firebase projects.

Objective:
Verify the real application using configured external services.

Expected affected paths:
- VERIFICATION.md
- TASK_DECOMPOSITION.md

Local-only configuration:
- .env

Acceptance criteria:
- Pusher is configured with the actual public client settings.
- Firebase Google authentication is enabled.
- At least 21 live test messages are received.
- Exactly one active Pusher WebSocket remains after settling.
- Switching rooms cleans up the previous connection.
- Old-room events do not appear in the active room.
- Google sign-in and sign-out work.
- No sensitive configuration is committed.

Manual verification:
- Open Chrome DevTools Network > WS.
- Identify the Pusher WebSocket connection.
- Send at least 21 test events using an authorized publisher.
- Inspect active and closed connections.
- Switch rooms and repeat the connection checks.
- Verify Firebase authentication in the browser.
- Save verification evidence locally.

If live services are unavailable, mark the relevant verification
as blocked instead of claiming a successful live check.

Commit:
docs(ex2.1): record live realtime and authentication verification

### T09 — Complete Final Review and Defense Preparation

Prerequisites: T08.

Objective:
Review the implementation, documentation and Git history.

Expected affected paths:
- README.md
- TASK_DECOMPOSITION.md
- VERIFICATION.md, if needed
- AI_FAILURE_AUDIT.md, only if actual incidents were recorded

Acceptance criteria:
- The final implementation satisfies the exercise scope.
- Automated tests, lint and build succeed.
- Documentation reflects actual verification results.
- No environment secrets are staged.
- Actual AI-related incidents are documented by the student.
- The student can explain and modify the implementation.

Defense topics:
- Why messages must not be effect dependencies.
- How the hook avoids stale callbacks.
- How channel subscriptions and cleanup work.
- Why React Strict Mode may initialize an effect twice.
- How to distinguish active and closed WebSockets.
- Public frontend configuration versus private server secrets.
- Firebase modular authentication.

Verification:
- npm run test -- --run
- npm run lint
- npm run build
- git status -sb
- git log --oneline -- .

Commit:
docs(ex2.1): finalize exercise documentation and defense notes

## 6. AI Failure Audit

The student maintains AI_FAILURE_AUDIT.md independently.

Only actual incidents should be recorded. Each entry should explain
the observed failure, verified root cause, manual correction and
verification results.

Do not invent incidents or claim unverified results.

## 7. Definition of Done

The exercise is complete when the real-time frontend maintains
one active Pusher connection during normal use, correctly cleans up
subscriptions, supports modular Firebase Google authentication,
passes relevant tests and has an accurate Git and verification history.

Any unresolved live verification blockers must be reported.
