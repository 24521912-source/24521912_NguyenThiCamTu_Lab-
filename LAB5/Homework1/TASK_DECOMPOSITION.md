
# Task decomposition - Homework 1.2

## Project overview

This project implements a full-stack interactive card-swipe deck using React, Express and Mongoose 8.

The main requirements are keyboard and pointer swipe interactions, LIFO undo, asymmetric derived scoring and database persistence.

The frontend and backend will be developed separately before integration. Swipe history will be the source of truth for the score and remaining profiles.

Additional API contracts for session identity, history loading and persistent undo are implementation choices made to keep the application consistent after a page reload.

## Status conventions

- Pending: The task has not started.
- In progress: The task is being implemented.
- Completed: The acceptance criteria have been checked and the task is ready to commit.

The file paths and test scripts below describe the planned structure. They may be adjusted during implementation when necessary.

## Task progress

| ID | Task | Status |
| --- | --- | --- |
| T01 | Project planning and repository baseline | Done |
| T02 | Full-stack application setup | DONE |
| T03 | MongoDB models and profile seeding | Done |
| T04 | Swipe and undo persistence API | done |
| T05 | Immutable swipe history and derived score | done |
| T06 | Responsive card deck interface | Pending |
| T07 | Keyboard swipe interactions | Pending |
| T08 | Pointer and touch swipe interactions | Pending |
| T09 | API client and persisted history loading | Pending |
| T10 | Serialized swipe and undo synchronization | Pending |
| T11 | Integration and regression testing | Pending |
| T12 | Documentation and final verification | Pending |

## T01 - Project planning and repository baseline

Goal:
Prepare the project documentation and establish a clean Git baseline.

Files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- .gitignore

Dependencies:
- None.

Acceptance criteria:
- The project scope is clearly documented.
- The implementation is divided into meaningful tasks.
- An empty AI failure audit template is available.
- Dependencies, build output and environment secrets are ignored by Git.
- Unrelated exercises are not included in the commit.

Verification:
- Get-ChildItem -Force -Name
- git status -sb
- git diff --check
- git diff --cached

Commit:
docs(homework1.2): establish project rules and implementation plan

## T02 - Full-stack application setup

Goal:
Initialize a React client and an Express server with a minimal development configuration.

Files:
- client/package.json
- client/package-lock.json
- client/src/
- client/vite.config.js
- server/package.json
- server/package-lock.json
- server/src/app.js
- server/src/index.js
- server/.env.example

Dependencies:
- T01.

Acceptance criteria:
- The React application starts locally.
- The Express server starts successfully.
- A health endpoint returns a predictable response.
- Development scripts and ports are documented.
- Environment secrets are not committed.
- The initial client lint and build checks pass.

Verification:
- npm --prefix client run dev
- npm --prefix client run lint
- npm --prefix client run build
- npm --prefix server run dev
- Request GET /api/health.

Commit:
chore(homework1.2): initialize React and Express applications

## T03 - MongoDB models and profile seeding

Goal:
Configure the database connection and create the profile and swipe models.

Files:
- server/src/config/database.js
- server/src/models/Profile.js
- server/src/models/Swipe.js
- server/src/scripts/seedProfiles.js
- server/.env.example
- server/package.json

Dependencies:
- T02.

Acceptance criteria:
- Mongoose 8 is used with async/await.
- The database connection is guarded by MONGODB_URI.
- Missing or invalid configuration produces a clear error.
- Fictional profiles can be seeded into a configured database.
- Profiles and swipe actions have stable identifiers.
- GET /api/profiles returns the available profiles.
- Profile queries use lean() where appropriate.

Verification:
- npm --prefix server run seed
- npm --prefix server run dev
- Request GET /api/profiles.
- Check database connection and profile records.
- npm --prefix server test
- npm --prefix client run lint
- npm --prefix client run build
- Run the seed script twice and check for duplicate profiles.
- Verify the missing MONGODB_URI guard.
Commit:
feat(homework1.2): configure MongoDB models and seed profiles

## T04 - Swipe and undo persistence API

Goal:
Implement the backend endpoints required to persist and retrieve swipe history.

Files:
- server/src/routes/swipes.js
- server/src/controllers/swipeController.js
- server/src/services/swipeService.js
- server/src/models/Swipe.js
- server/src/app.js
- server/tests/swipes.test.js
- server/package.json
- README.md
Dependencies:
- T03.

Acceptance criteria:
- POST /api/swipe creates a valid swipe record and returns HTTP 201.
- Invalid requests return predictable HTTP errors.
- Swipe history can be retrieved for a defined session.
- The latest action can be removed through a persistent undo operation.
- Duplicate actions are prevented.
- Undo does not remove another session's data.
- The API contracts are covered by tests.

Verification:
- npm --prefix server test
- Send valid and invalid swipe requests.
- Retrieve persisted history.
- Undo the latest action and retrieve history again.

Commit:
feat(homework1.2): implement swipe history and undo API

## T05 - Immutable swipe history and derived score

Goal:
Implement the core swipe and undo logic independently of the interface.

Files:
- client/src/features/swipe/swipeState.js
- client/src/features/swipe/SwipeState.jsx
- client/src/features/swipe/swipeState.test.js

Dependencies:
- T02.

Acceptance criteria:
- Right maps to LIKE.
- Left maps to PASS.
- Up maps to SUPER_LIKE.
- LIKE contributes 10 points.
- Every other action contributes negative 5 points.
- Score is derived directly from history.
- History updates do not mutate previous arrays.
- Undo removes the latest action first.
- Undo restores the corresponding profile.
- Empty history and exhausted decks are handled safely.
- Duplicate action IDs are rejected.
- Stale interactions cannot swipe an unintended profile.
- Restored profiles can be swiped again after undo.
Verification:
- npm --prefix client test
- npm --prefix client run lint

Commit:
feat(homework1.2): implement immutable swipe history and scoring

## T06 - Responsive card deck interface

Goal:
Build an accessible and responsive card deck interface.

Files:
- client/src/features/swipe/SwipeDeck.jsx
- client/src/components/ProfileCard.jsx
- client/src/components/SwipeControls.jsx
- client/src/components/ScoreDisplay.jsx
- client/src/App.jsx
- client/src/index.css
- client/src/features/swipe/SwipeDeck.test.jsx

Dependencies:
- T05.

Acceptance criteria:
- The current profile is displayed.
- Like, pass, super like and undo controls are available.
- Buttons have accessible names and visible focus.
- The interface displays the derived score.
- Undo is disabled when history is empty.
- An exhausted deck displays an appropriate empty state.
- The layout works on mobile and desktop screens.

Verification:
- npm --prefix client test
- npm --prefix client run lint
- npm --prefix client run build
- Check mobile and desktop layouts in the browser.

Commit:
feat(homework1.2): build responsive swipe deck interface

## T07 - Keyboard swipe interactions

Goal:
Support keyboard-based swipe and undo operations.

Files:
- client/src/features/swipe/SwipeListeners.jsx
- client/src/features/swipe/SwipeDeck.jsx
- client/src/features/swipe/keyboard.test.jsx

Dependencies:
- T06.

Acceptance criteria:
- ArrowLeft triggers a left swipe.
- ArrowRight triggers a right swipe.
- ArrowUp triggers an upward swipe.
- Backspace triggers undo.
- Repeated key events do not create duplicate actions.
- Editable inputs are not interrupted.
- Event listeners are cleaned up.
- Keyboard actions use the same logic as buttons.

Verification:
- npm --prefix client test
- npm --prefix client run lint
- Test keyboard controls manually in the browser.

Commit:
feat(homework1.2): support accessible keyboard swipe controls

## T08 - Pointer and touch swipe interactions

Goal:
Support pointer gestures using the same action pipeline as keyboard controls.

Files:
- client/src/features/swipe/SwipeListeners.jsx
- client/src/features/swipe/SwipeDeck.jsx
- client/src/features/swipe/pointer.test.jsx
- client/src/index.css

Dependencies:
- T07.

Acceptance criteria:
- Pointer gestures track their starting and ending positions.
- Horizontal swipe movement must exceed 50 pixels.
- Upward gestures follow a documented threshold.
- Diagonal gestures follow a consistent direction policy.
- Short and cancelled gestures do not create actions.
- Touch scrolling is handled appropriately.
- Pointer and keyboard interactions produce equivalent actions.
- Pointer listeners are cleaned up.

Verification:
- npm --prefix client test
- npm --prefix client run lint
- Test mouse and touch gestures in the browser.

Commit:
feat(homework1.2): implement pointer and touch swipe gestures

## T09 - API client and persisted history loading

Goal:
Replace local demonstration data with server-provided profiles and history.

Files:
- client/src/api/swipeApi.js
- client/src/hooks/useSwipeSession.js
- client/src/features/swipe/SwipeDeck.jsx
- client/src/api/swipeApi.test.js
- client/.env.example

Dependencies:
- T04.
- T08.

Acceptance criteria:
- Profiles are loaded from GET /api/profiles.
- A stable session identifier is maintained.
- Persisted swipe history is loaded on startup.
- The remaining deck and score are derived from loaded history.
- HTTP responses are checked before reading successful results.
- Loading and network errors are displayed.
- Cancellable reads use AbortController where appropriate.

Verification:
- npm --prefix client test
- npm --prefix client run lint
- Start both applications and load the deck.
- Reload the page and check history restoration.

Commit:
feat(homework1.2): load profiles and persisted swipe history

## T10 - Serialized swipe and undo synchronization

Goal:
Keep frontend state consistent with successful backend mutations.

Files:
- client/src/hooks/useSwipeSession.js
- client/src/api/swipeApi.js
- client/src/features/swipe/SwipeDeck.jsx
- client/src/hooks/useSwipeSession.test.jsx
- server/src/services/swipeService.js

Dependencies:
- T09.

Acceptance criteria:
- Swipe actions are persisted before being presented as successful.
- Undo removes the latest persisted action.
- Successful actions update local history.
- Failed writes do not change confirmed history or score.
- Overlapping swipe and undo requests are prevented.
- Rapid interactions do not create duplicate actions.
- Reloading restores the confirmed application state.
- Mutation errors are communicated clearly.

Verification:
- npm --prefix client test
- npm --prefix server test
- Test rapid interactions.
- Test multiple undo operations.
- Test failed requests and page reloads.

Commit:
feat(homework1.2): synchronize swipe and undo mutations safely

## T11 - Integration and regression testing

Goal:
Verify the complete application against its functional requirements.

Files:
- client/src/features/swipe/integration.test.jsx
- server/tests/integration/
- server/package.json
- client/package.json
- TESTING.md

Dependencies:
- T10.

Acceptance criteria:
- Keyboard, pointer and button actions behave consistently.
- Multiple undo actions follow LIFO order.
- The score follows the original lecture formula.
- Reloading preserves confirmed swipe history.
- Invalid API requests are handled correctly.
- Failed writes and rapid actions are covered by regression tests.
- Database integration tests use an explicitly configured test database.
- Existing tests, lint checks and production builds pass.

Verification:
- npm --prefix client test
- npm --prefix server test
- npm --prefix server run test:integration
- npm --prefix client run lint
- npm --prefix client run build
- Complete the manual browser verification checklist.
- npm --prefix client run build
- npm --prefix server test
Commit:
test(homework1.2): verify full-stack swipe deck behavior

## T12 - Documentation and final verification

Goal:
Complete the project documentation and prepare for the final demonstration.

Files:
- README.md
- TESTING.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, if updated

Dependencies:
- T11.

Acceptance criteria:
- Setup instructions match the actual implementation.
- Environment configuration uses safe examples.
- API endpoints and session behavior are documented.
- Direction mappings, scoring and pointer policies are explained.
- Known limitations and implementation decisions are recorded.
- Final verification results reflect actual local checks.
- All completed tasks are marked correctly.
- Any genuine AI-related incidents are documented by the student.

Verification:
- npm --prefix client test
- npm --prefix server test
- npm --prefix server run test:integration
- npm --prefix client run lint
- npm --prefix client run build
- git diff --check
- git status -sb

Commit:
docs(homework1.2): finalize documentation and verification notes
