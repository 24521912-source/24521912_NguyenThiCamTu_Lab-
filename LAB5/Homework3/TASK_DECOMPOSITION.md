# Task Decomposition - Lab 5 Homework 3

## Project overview

- Project: Multi-Room Real-Time Chat & Production Deploy
- Course: UIT Web Application Development
- Assignment: Lab 5 Homework 3
- Environment: Windows, PowerShell, VS Code
- Node.js: v24.14.0
- npm: 11.9.0
- Version control: Git
- Branch: main

## Project goals

Build and deploy a functional multi-room chat application using React, Express, MongoDB, Firebase Authentication and Pusher Channels.

The application must support:

- Community Appeal Hub (#JusticeForHimassTanVuu).
- Hen Ho Nhung Khong Yeu (Khiem & Huong Giang).
- Google OAuth authentication.
- Server-side Firebase token verification.
- Protected and room-scoped message operations.
- MongoDB Change Streams.
- Room-specific real-time message delivery.
- One active WebSocket connection per authenticated browser tab.
- Responsive and accessible chat workspace.
- A working production deployment.

## Development approach

The project is divided into 12 meaningful tasks. Each task should produce an atomic commit.

Task boundaries may be adjusted when actual implementation or integration issues require changes.

The existing exercises and homework assignments must remain unaffected.

Test commands listed below are planned commands. They must be aligned with the actual package scripts created during implementation.

## Status definitions

- Pending: Not started.
- In Progress: Currently being implemented.
- Blocked: Cannot continue until an issue is resolved.
- Done: Implementation and relevant checks are complete.

## Task summary

| ID | Task | Status |
|---|---|---|
| T01 | Project Planning and Task Decomposition | done |
| T02 | Full-Stack Scaffolding and Environment Setup | Pending |
| T03 | MongoDB Replica Set and Message Data Model | Pending |
| T04 | Firebase Google OAuth and Token Verification | Pending |
| T05 | Protected Chat API and Room Authorization | Pending |
| T06 | MongoDB Change Streams and Pusher Broadcasting | Pending |
| T07 | Pure Reducer and Split Context Architecture | Pending |
| T08 | Multi-Room Chat and Responsive Workspace | Pending |
| T09 | Leak-Free Real-Time Hook and History Reconciliation | Pending |
| T10 | Security, Real-Time and Accessibility Verification | Pending |
| T11 | Production Deployment and Live Verification | Pending |
| T12 | Final Documentation and Submission Review | Pending |

---

## T01 - Project Planning and Task Decomposition

Status: done

### Goal

Establish the development workflow, project scope and task plan before writing application code.

### Prerequisites

- Existing Git repository.
- Node.js and npm.
- Docker and Docker Compose.
- Existing project rules.

### Relevant files

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

### Implementation

- Inspect the current environment.
- Identify existing repository changes.
- Preserve the user-written project rules.
- Define implementation tasks and acceptance criteria.
- Prepare an empty AI failure audit template.

### Acceptance criteria

- Project scope is documented.
- Tasks have clear responsibilities.
- The audit template contains no fabricated incidents.
- Existing assignments remain unchanged.
- No secrets or unrelated files are staged.

### Edge cases

- Existing uncommitted changes outside Homework3.
- Existing local commits that have not been pushed.

### Verification

- git status -sb
- git diff --check
- git diff --cached

### Suggested commit

docs(homework3): initialize project rules and task plan

---

## T02 - Full-Stack Scaffolding and Environment Setup

Status: Pending

### Goal

Create an independently runnable frontend and backend with reproducible development configuration.

### Prerequisites

- T01 completed.

### Relevant paths

- client/
- server/
- .gitignore
- client/.env.example
- server/.env.example
- Package manifests and lockfiles

### Implementation

- Initialize React 19 with Vite.
- Initialize Express 5 with Mongoose 8.
- Configure development, testing and build scripts.
- Add an API health endpoint.
- Configure development API access.
- Define safe environment variable placeholders.
- Ignore dependencies, build artifacts and secret files.
- Use available ports without interfering with previous assignments.

### Acceptance criteria

- Frontend starts successfully.
- Backend starts successfully.
- Health endpoint returns HTTP 200.
- Frontend production build succeeds.
- Environment examples contain placeholders only.
- Project can be installed independently.

### Edge cases

- Occupied ports.
- Windows native dependency issues.
- Missing environment variables.

### Verification

- npm install
- npm run dev
- npm run lint
- npm run build
- API health request

### Suggested commit

chore(homework3): scaffold full-stack application and environment

---

## T03 - MongoDB Replica Set and Message Data Model

Status: Pending

### Goal

Prepare persistent message storage with real MongoDB Change Streams support.

### Prerequisites

- T02 completed.
- Docker available.

### Relevant paths

- compose.yaml
- server/src/config/
- server/src/models/
- server/src/constants/
- server/test/

### Implementation

- Inspect existing MongoDB containers and available ports.
- Configure an isolated MongoDB replica set.
- Configure database connection and shutdown.
- Define two stable room identifiers.
- Create the message schema.
- Add validation, timestamps and appropriate indexes.
- Define a consistent serialized message format.

### Acceptance criteria

- Replica set is initialized.
- MongoDB reports an available primary.
- Backend connects to the correct database.
- Messages persist with stable identifiers.
- Invalid message documents are rejected.
- Change Streams are supported.

### Edge cases

- Replica set initialization delay.
- MongoDB unavailable.
- Unknown room identifier.
- Invalid or oversized message.

### Verification

- docker compose config
- docker compose ps
- Replica set status check
- npm test

### Suggested commit

feat(homework3): configure replica set and message data model

---

## T04 - Firebase Google OAuth and Token Verification

Status: Pending

### Goal

Implement Google sign-in and secure server-side identity verification.

### Prerequisites

- T02 and T03 completed.
- Firebase project configured.

### Relevant paths

- client/src/config/
- client/src/auth/
- server/src/config/
- server/middleware/verifyFirebaseToken.js
- client/.env.example
- server/.env.example

### Implementation

- Configure the modular Firebase client SDK.
- Implement Google popup authentication.
- Add authentication state handling and cleanup.
- Implement sign-out and token retrieval.
- Initialize Firebase Admin once.
- Verify Bearer tokens before protected operations.
- Attach verified identity to the request.

### Acceptance criteria

- Google sign-in works with a real account.
- Sign-out clears the authenticated session.
- Valid Firebase tokens are accepted.
- Missing, malformed and invalid tokens return HTTP 401.
- Private credentials remain server-side.

### Edge cases

- Authentication popup blocked or closed.
- Expired token.
- Unauthorized Firebase domain.
- Missing Firebase Admin configuration.

### Verification

- npm test
- Manual Google sign-in and sign-out
- Authenticated and unauthenticated API requests

### Suggested commit

feat(homework3): implement Firebase authentication and token guard

---

## T05 - Protected Chat API and Room Authorization

Status: Pending

### Goal

Implement secure room-scoped message history and message creation.

### Prerequisites

- T03 and T04 completed.

### Relevant paths

- server/src/routes/
- server/src/controllers/
- server/src/services/
- server/src/middleware/
- server/test/

### Implementation

- Define a consistent REST API contract.
- Implement bounded room-specific message history.
- Implement authenticated message creation.
- Validate room identifiers and message bodies.
- Derive sender information from verified Firebase identity.
- Enforce server-side room access rules.
- Implement predictable API error responses.
- Prepare the authorization policy for private Pusher channels.

### Acceptance criteria

- Authenticated users can retrieve permitted room history.
- Valid messages are persisted.
- Unauthorized requests are rejected before database writes.
- Client-supplied identity and privileged roles cannot be trusted.
- Messages from different rooms remain isolated.

### Edge cases

- Unknown room.
- Empty or oversized message.
- Spoofed sender identity.
- Invalid authentication token.
- Database failure.

### Verification

- npm test
- Valid and invalid API requests
- Database persistence and isolation checks

### Suggested commit

feat(homework3): implement protected room-scoped chat API

---

## T06 - MongoDB Change Streams and Pusher Broadcasting

Status: Pending

### Goal

Broadcast persisted messages to the correct room using database insert events.

### Prerequisites

- T03, T04 and T05 completed.
- Pusher Channels application configured.

### Relevant paths

- server/src/config/
- server/src/services/
- server/src/routes/
- server/test/
- server/.env.example

### Implementation

- Configure the Pusher server SDK.
- Define consistent private channel names and event names.
- Implement authenticated channel authorization.
- Create a controlled process-level Change Stream.
- Filter insert events for supported rooms.
- Broadcast serialized messages to the matching channel.
- Handle stream failures and graceful shutdown.
- Avoid duplicate watchers and direct POST broadcasting.

### Acceptance criteria

- A real MongoDB insert triggers the correct Pusher event.
- Unsupported rooms are not broadcast.
- Unauthorized channel subscriptions are rejected.
- Only one intended watcher runs per backend process.
- Stream resources are closed during shutdown.

### Edge cases

- Pusher request failure.
- Database disconnection.
- Duplicate watcher initialization.
- Invalid or unsupported channel name.

### Verification

- npm test
- Real MongoDB insert
- Pusher event inspection
- Stream lifecycle and shutdown checks

### Suggested commit

feat(homework3): broadcast database insert events through Pusher

---

## T07 - Pure Reducer and Split Context Architecture

Status: Pending

### Goal

Implement predictable shared chat state without unnecessary effects.

### Prerequisites

- T05 completed.
- T06 event contract available.

### Relevant paths

- client/src/context/
- client/src/reducers/
- client/src/utils/
- Client test files

### Implementation

- Define the initial chat state.
- Implement a pure reducer.
- Separate state and dispatch contexts.
- Normalize messages using stable MongoDB identifiers.
- Maintain room-specific messages.
- Merge history and incoming events without duplicates.
- Derive active-room data during rendering.

### Acceptance criteria

- Reducer contains no network or subscription side effects.
- Room-specific state remains isolated.
- Duplicate message identifiers do not create duplicate entries.
- Messages are ordered consistently.
- Dispatch identity remains stable.

### Edge cases

- Duplicate messages.
- Out-of-order messages.
- Empty history.
- Unknown room events.
- Invalid message payloads.

### Verification

- npm test
- npm run lint

### Suggested commit

feat(homework3): implement pure chat reducer and split contexts

---

## T08 - Multi-Room Chat and Responsive Workspace

Status: Pending

### Goal

Build an accessible chat interface for both required rooms.

### Prerequisites

- T04, T05 and T07 completed.

### Relevant paths

- client/src/components/
- client/src/hooks/
- client/src/services/
- client/src/styles/ChatWorkspace.css
- Client test files

### Implementation

- Build the authentication interface.
- Build the room drawer and active-room indicator.
- Build message history and message composer components.
- Connect the interface to protected REST operations.
- Display loading, empty and error states.
- Use CSS container queries.
- Configure the chatWorkspace container.
- Implement drawer behavior at the 600px breakpoint.
- Add accessible controls, labels and focus indicators.
- Use plain text rendering for messages.

### Acceptance criteria

- Users can navigate between both rooms.
- Authenticated users can send messages.
- Room history loads correctly.
- The drawer responds to container width.
- aria-expanded reflects the actual drawer state.
- Collapsed controls are not keyboard-focusable.
- Interactive targets are at least 44 by 44 pixels.

### Edge cases

- Empty room.
- Failed message submission.
- Narrow container inside a wide viewport.
- Long message text.
- Keyboard-only navigation.

### Verification

- npm test
- npm run lint
- npm run build
- Manual responsive and keyboard checks

### Suggested commit

feat(homework3): build accessible multi-room chat workspace

---

## T09 - Leak-Free Real-Time Hook and History Reconciliation

Status: Pending

### Goal

Integrate live room updates without leaking sockets or duplicating messages.

### Prerequisites

- T06, T07 and T08 completed.

### Relevant paths

- client/src/hooks/useRealtimeRoom.js
- client/src/services/
- client/src/context/
- Client test files

### Implementation

- Initialize one intended Pusher connection per authenticated tab.
- Subscribe to the active private room channel.
- Bind and unbind the message event.
- Unsubscribe and disconnect at the appropriate lifecycle boundaries.
- Keep subscription dependencies stable.
- Abort stale history requests.
- Merge history, server acknowledgments and live events by message ID.
- Recover missed messages after reconnect.
- Handle logout and React StrictMode remounting.

### Acceptance criteria

- Same-room messages appear without a page refresh.
- Room switching does not leak subscriptions.
- Duplicate events do not duplicate messages.
- Old-room responses cannot overwrite active-room state.
- Logout releases owned connection resources.
- Receiving messages does not recreate the WebSocket connection.

### Edge cases

- Rapid room switching.
- Reconnect after network loss.
- Events arriving during history loading.
- StrictMode remount.
- Expired authentication token.

### Verification

- npm test
- npm run lint
- Chrome DevTools WebSocket inspection
- Two independent browser sessions

### Suggested commit

feat(homework3): integrate leak-free realtime subscriptions

---

## T10 - Security, Real-Time and Accessibility Verification

Status: Pending

### Goal

Verify assignment requirements and resolve integration defects before deployment.

### Prerequisites

- T02 through T09 completed.

### Relevant paths

- client test files
- server/test/
- Application source files
- VERIFICATION.md
- AI_FAILURE_AUDIT.md

### Implementation

- Run frontend and backend regression tests.
- Verify missing, malformed and invalid token rejection.
- Check that rejected requests do not write or broadcast messages.
- Verify sender identity cannot be spoofed.
- Test private channel authorization.
- Send at least 20 messages and inspect active WebSocket connections.
- Verify room isolation using independent browser sessions.
- Verify persistence after reload.
- Test responsive drawer behavior above and below 600px.
- Measure touch target dimensions and chat bubble contrast.
- Run Lighthouse Accessibility.
- Document actual results and limitations.

### Acceptance criteria

- Relevant automated tests pass.
- Real Google OAuth works.
- Real database inserts produce live events.
- One active WebSocket connection per authenticated tab is demonstrated across at least 20 messages.
- Room isolation is demonstrated.
- Interactive targets meet the 44 by 44 pixel requirement.
- Chat bubble text contrast reaches at least 4.5:1.
- Lighthouse Accessibility reaches at least 95.
- No test results are fabricated.

### Edge cases

- Rapid consecutive messages.
- Failed subscriptions.
- Network interruption.
- Repeated login and logout.
- Keyboard focus after drawer changes.

### Verification

- npm test
- npm run lint
- npm run build
- Chrome DevTools
- Lighthouse
- Manual cross-session checks

### Suggested commit

test(homework3): verify security realtime behavior and accessibility

---

## T11 - Production Deployment and Live Verification

Status: Pending

### Goal

Deploy the complete application to a public HTTPS environment.

### Prerequisites

- T10 completed.
- Supported hosting provider selected.
- Production MongoDB, Firebase and Pusher configuration available.

### Relevant paths

- Production build configuration
- Server startup configuration
- Deployment configuration files
- Environment variable examples
- VERIFICATION.md

### Implementation

- Review current hosting provider requirements.
- Select hosting that supports a persistent Node.js process.
- Configure a supported production MongoDB deployment.
- Configure production environment variables.
- Configure Firebase authorized domains.
- Configure frontend and backend origins.
- Deploy the production application.
- Verify health, authentication and real-time behavior.
- Record the actual deployed URL and observed results.

### Acceptance criteria

- Public HTTPS URL is available.
- Production API health check succeeds.
- Google OAuth works on the deployed domain.
- Authenticated messages are persisted.
- Change Streams operate in production.
- Cross-client real-time delivery works.
- Room isolation and reload persistence work.
- No private credentials are committed.

### Edge cases

- Hosting service sleep or restart.
- Unauthorized Firebase domain.
- Incorrect production origin.
- MongoDB network restrictions.
- Missing environment variables.
- Hosting plan limitations.

### Verification

- Production build
- Public API health request
- Production Google sign-in
- Two independent browser sessions
- Production WebSocket inspection

### Suggested commit

chore(homework3): configure production deployment and verify live application

---

## T12 - Final Documentation and Submission Review

Status: Pending

### Goal

Prepare a reproducible, documented and verifiable assignment submission.

### Prerequisites

- T01 through T11 completed or remaining blockers explicitly documented.

### Relevant files

- README.md
- VERIFICATION.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- Project_rules.md

### Implementation

- Document project features and architecture.
- Document local installation and startup.
- Document environment configuration without secrets.
- Reference the assignment code contract.
- Explain Firebase token verification.
- Explain responsive drawer implementation.
- Document Change Stream and WebSocket lifecycle guarantees.
- Include the verified production URL.
- Review genuine AI failure audit entries.
- Review repository status and submission requirements.
- Prepare key technical concepts for the project defense.

### Acceptance criteria

- README contains reproducible setup instructions.
- Actual verification results are documented.
- Production URL is recorded only after verification.
- AI failure audit contains genuine user-written analysis.
- All task statuses accurately reflect completed work.
- No secret files or unrelated assignment changes are included.
- Remaining limitations are clearly disclosed.

### Edge cases

- External deployment blockers.
- Incomplete manual verification.
- Accidentally staged secrets or unrelated files.

### Verification

- npm test
- npm run lint
- npm run build
- git diff --check
- git status -sb
- git log --oneline

### Suggested commit

docs(homework3): finalize project documentation and submission review

---

## Final submission checklist

- [ ] Two functional chat rooms.
- [ ] Google OAuth authentication.
- [ ] Server-side Firebase token verification.
- [ ] Protected message operations.
- [ ] Room-specific private channel authorization.
- [ ] MongoDB replica set or supported production deployment.
- [ ] Scoped MongoDB Change Streams.
- [ ] Room-specific Pusher broadcasting.
- [ ] Pure reducer and split contexts.
- [ ] Stable message identifiers and deduplication.
- [ ] Leak-free real-time subscriptions.
- [ ] One active WebSocket across at least 20 messages.
- [ ] Responsive container-query layout.
- [ ] Accessible drawer behavior.
- [ ] Minimum 44px interactive targets.
- [ ] Minimum 4.5:1 chat bubble text contrast.
- [ ] Lighthouse Accessibility score of at least 95.
- [ ] Passing automated tests.
- [ ] Successful production build.
- [ ] Verified public deployment URL.
- [ ] Genuine AI failure audit.
- [ ] Complete README.
- [ ] Clean Homework3 commit history.
- [ ] No committed secrets.
