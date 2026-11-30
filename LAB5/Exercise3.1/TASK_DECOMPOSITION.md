# Task Decomposition — Lab 5, Exercise 3.1

## Project Overview

**Exercise:** Exposing React Tools via navigator.modelContext

**Objective:** Build a React application that exposes a read-only evidence search tool through the supported browser WebMCP API.

**Technology Stack:**

- React 19
- Vite
- JavaScript
- WebMCP
- Vitest
- React Testing Library
- npm and Git

The application will use fictional FPS telemetry and handcam evidence records. Manual evidence search must remain functional even when native WebMCP is unavailable.

The WebMCP implementation must follow verified official documentation. Differences between the lecture example and the supported browser API must be documented.

## Development Workflow

Each implementation task follows this process:

1. Define the expected behavior and contract.
2. Write a failing test where applicable.
3. Implement the minimum necessary code.
4. Run the tests and verify the behavior.
5. Refactor when necessary.
6. Update the task status.
7. Create an atomic Git commit.

## Task Status

| ID | Task | Dependencies | Status |
|---|---|---|---|
| T01 | Prepare project documentation | None | DONE |
| T02 | Configure React 19 and testing environment | T01 | DONE |
| T03 | Create fictional evidence dataset | T02 | DONE |
| T04 | Implement read-only evidence search | T03 | DONE |
| T05 | Define WebMCP tool contract | T04 | DONE |
| T06 | Implement WebMCP registration hook | T05 | DONE |
| T07 | Verify registration lifecycle and safety | T06 | DONE |
| T08 | Build evidence search interface | T04, T07 | DONE |
| T09 | Verify browser integration | T08 | DONE |
| T10 | Finalize testing and documentation | T09 | DONE |

## T01 — Prepare Project Documentation

**Objective:** Establish the project scope, development workflow and implementation plan.

**Files:**

- project-rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

**Acceptance Criteria:**

- Project rules are documented.
- Tasks have clear dependencies and acceptance criteria.
- An empty audit file is available.
- Previous exercises remain unchanged.

**Verification:** Inspect the files, review staged changes and check Git status.

**Commit:** `docs(ex3.1): define project rules and task decomposition`

## T02 — Configure React 19 and Testing Environment

**Objective:** Initialize a minimal React application with a working testing environment.

**Files:**

- package.json
- package-lock.json
- .gitignore
- index.html
- vite.config.js
- eslint.config.js
- src/main.jsx
- src/App.jsx
- src/test/setup.js
- src/App.test.jsx

**Acceptance Criteria:**

- React 19 is installed.
- The development server starts successfully.
- A basic automated test passes.
- Linting and production build succeed.
- Existing project documentation is preserved.

**Verification:** Run npm run dev, npm test, npm run lint and npm run build.

**Commit:** `chore(ex3.1): initialize React and testing environment`

## T03 — Create Fictional Evidence Dataset

**Objective:** Provide a small, consistent dataset shared by the application and WebMCP tool.

**Files:**

- src/data/evidenceClips.js
- src/data/evidenceClips.test.js

**Contract:** Each clip contains a unique ID, player name, title, FPS value and telemetry information.

**Acceptance Criteria:**

- Every clip has a stable and unique ID.
- Required fields have valid types.
- All records are clearly identified as fictional demonstration data.
- No external database is required.

**Verification:** Run dataset validation tests.

**Commit:** `feat(ex3.1): add fictional evidence clip dataset`

## T04 — Implement Read-Only Evidence Search

**Objective:** Implement a reusable queryClips function.

**Files:**

- src/services/queryClips.js
- src/services/queryClips.test.js

**Contract:** Accept a player name and return matching evidence clips using trimmed, case-insensitive partial matching.

**Acceptance Criteria:**

- Valid queries return matching clips.
- Empty and whitespace-only queries return no results.
- Unknown players return no results.
- Invalid input is handled consistently.
- Search operations do not modify the source dataset.
- Returned results are serializable.

**Verification:** Run search and input validation tests.

**Commit:** `feat(ex3.1): implement read-only evidence search`

## T05 — Define WebMCP Tool Contract

**Objective:** Define the searchEvidenceClips tool using the verified WebMCP API.

**Files:**

- src/mcp/evidenceTool.js
- src/mcp/evidenceTool.test.js

**Acceptance Criteria:**

- Official documentation is reviewed before implementation.
- The tool name is searchEvidenceClips.
- The input schema requires a player string.
- The tool includes a meaningful description and supported read-only annotation.
- Runtime input validation is implemented.
- Tool execution delegates to queryClips.
- The result follows the supported WebMCP response format.

**Verification:** Run schema, execution, invalid input and read-only behavior tests.

**Commit:** `feat(ex3.1): define read-only WebMCP tool contract`

### T05 Notes — Verified WebMCP API (checked 2026-11-30)

**Sources reviewed:**

- W3C Web Machine Learning Community Group, *WebMCP*, Draft Community Group Report, 29 November 2026: https://webmachinelearning.github.io/webmcp/
- Chrome for Developers, *Agentic JavaScript Tools*: https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/agentic-javascript-tools

**Verified API surface:**

- Entry point: `document.modelContext` (secure context only: HTTPS or localhost).
- Registration: `registerTool(tool, { signal })` returns a Promise.
- Cleanup: abort the `AbortSignal` passed at registration. There is no `unregisterTool()`.
- Tool dictionary: required `name`, `description` and `execute`; optional `title`, `inputSchema`, `outputSchema` and `annotations`.
- Annotations: `readOnlyHint`, `untrustedContentHint`, `consequentialHint` and `debugging`, all defaulting to `false`.
- Execute callback: `execute(input, { signal })` may return any JSON-serializable value.
- Errors: a thrown error reaches the agent only as a generic failure, so recoverable errors are returned as `{ error }`.
- Duplicate tool name: registration rejects with `InvalidStateError` (spec summary; not read verbatim).
- Feature detection: `'modelContext' in document` plus a check that `registerTool` is a function.

**Differences from the lecture example (PDF page 15):**

| Lecture example | Verified API | Decision |
|---|---|---|
| `navigator.modelContext` | `document.modelContext`; Chrome notes `navigator.modelContext` was deprecated in Chromium 150 | Use `document.modelContext` |
| `parameters` | `inputSchema` (JSON Schema object) | Use `inputSchema` |
| Top-level `readOnlyHint: true` | `annotations: { readOnlyHint: true }` | Use `annotations` |
| `unregisterTool(name)` on unmount | Abort the registration `AbortSignal` | Use `AbortController` in the hook (T06) |
| Result shape not verified | Any JSON-serializable value | Return `{ player, count, clips, notice }` or `{ error }` |

Unchanged from the lecture: the tool name `searchEvidenceClips`, the `player` string input, delegation to `queryClips(player)`, read-only intent, feature detection and cleanup on unmount.

`readOnlyHint` is only a hint to the agent. Read-only behavior is enforced by the implementation: the dataset is deeply frozen, `queryClips` returns copies, and `execute` does no writes.

## T06 — Implement WebMCP Registration Hook

**Objective:** Connect the evidence tool to the browser through a custom React hook.

**Files:**

- src/hooks/useEvidenceMcp.js
- src/hooks/useEvidenceMcp.test.jsx

**Acceptance Criteria:**

- Registration is performed inside useEffect.
- Browser API availability is checked before registration.
- The tool is registered using the verified WebMCP API.
- Unmounting cleans up the registration.
- Unsupported browsers do not crash the application.
- Registration failures are handled gracefully.

**Verification:** Run hook registration and cleanup tests with a clearly identified mock.

**Commit:** `feat(ex3.1): register evidence tool through WebMCP hook`

## T07 — Verify Registration Lifecycle and Safety

**Objective:** Ensure reliable WebMCP registration during React lifecycle changes.

**Files:**

- src/hooks/useEvidenceMcp.js
- src/hooks/useEvidenceMcp.test.jsx

**Acceptance Criteria:**

- React Strict Mode does not leave duplicate registrations.
- Repeated mounting and unmounting work correctly.
- Each successful registration has appropriate cleanup.
- Failed registrations do not remove another component's tool.
- Tool execution does not mutate application data.
- Mocked browser APIs are restored after testing.

**Verification:** Run lifecycle, duplicate prevention and failure handling tests.

**Commit:** `test(ex3.1): verify WebMCP lifecycle and registration safety`

### T07 Notes

- Lifecycle tests were placed in a separate file, `src/hooks/useEvidenceMcp.lifecycle.test.jsx`. The hook needed no changes.
- All lifecycle tests use the test-only mock in `src/test/mockModelContext.js`. They do not prove native browser support.
- The tests were checked by temporarily injecting bugs into the hook and reverting them afterwards:
  - Removing `controller.abort()` from the cleanup was caught by 6 tests.
  - Removing the `isCurrent` guard on the success path was caught by the late stale success test.
  - Removing the `isCurrent` guard on the error path was caught by the late stale failure test.
- The first version of the test file did not catch a missing `isCurrent` guard: React ignores state updates after unmount, so the post-unmount test could not fail. Two Strict Mode tests with controlled promises were added, in which a stale registration settles after the current one.

## T08 — Build Evidence Search Interface

**Objective:** Provide a simple interface for manually searching evidence clips.

**Files:**

- src/App.jsx
- src/App.css
- src/App.test.jsx

**Acceptance Criteria:**

- Users can search clips by player name.
- Results display fictional evidence details.
- Empty and unmatched queries have clear feedback.
- The interface is responsive and keyboard accessible.
- Manual search works without native WebMCP.
- WebMCP availability and registration status are represented accurately.

**Verification:** Run UI tests and manually inspect the application in a browser.

**Commit:** `feat(ex3.1): build accessible evidence search interface`

### T08 Notes

- Search runs on form submit (button or Enter). Results are derived during render from the submitted query with `queryClips`; no effect or duplicated state is used.
- The WebMCP status region (`role="status"`) shows the real hook state: Not available, Registering, Registered or Failed with the error name.
- Added `@testing-library/user-event` as a dev dependency so the tests can use realistic keyboard input (Tab, typing and Enter).
- Added an empty inline favicon (`data:,`) to `index.html`, which removes a `favicon.ico` 404 console error.
- Manual browser check (Playwright Chromium 158, `http://localhost:5179`, 2026-11-30):
  - `document.modelContext` and `navigator.modelContext` were both absent, and the status showed "Not available".
  - A keyboard-only search (Tab, typing `nova`, Enter) returned 3 clips, and the focus ring was visible.
  - At a 375px viewport there was no horizontal overflow, and the button stacked below the input.
  - The only console error was the favicon 404, which is now fixed.

## T09 — Verify Browser Integration

**Objective:** Verify the tool in a supported native browser environment when available.

**Files:**

- README.md
- TASK_DECOMPOSITION.md

**Acceptance Criteria:**

- The installed browser version is checked.
- Official WebMCP support instructions are reviewed.
- Native API availability is verified.
- Tool registration, execution and cleanup are checked using supported browser tooling where available.
- Any native browser limitation is documented.
- Mock-based tests are not presented as native integration evidence.

**Verification:** Perform manual browser checks and record actual results locally.

**Commit:** `docs(ex3.1): record WebMCP browser verification`

### T09 Notes

- Installed browsers: Chrome 158.0.8127.38 and Edge 158.0.4370.45. Only Chrome was tested.
- Chrome 158 without a flag: `document.modelContext` is absent, and the app shows "Not available".
- Chrome 158 with `enable-webmcp-testing` enabled (temporary isolated profile, headless, inspected through the DevTools Protocol):
  - The tool was natively registered and returned by `getTools()` with the expected schema and annotations.
  - `executeTool` returned 3 clips for `nova` and a structured error for a blank player.
  - A duplicate name was rejected with `InvalidStateError`.
  - Aborting the signal removed a probe tool.
- Full results and limitations are in `README.md` under "Browser Verification". Mock-based tests are listed separately and are not presented as native evidence.

## T10 — Finalize Testing and Documentation

**Objective:** Complete the exercise and prepare for the live defense.

**Files:**

- README.md
- TASK_DECOMPOSITION.md
- Relevant implementation and test files, if fixes are required

**Acceptance Criteria:**

- All automated tests pass.
- Linting and production build succeed.
- The application remains functional without WebMCP.
- Native verification results or limitations are documented honestly.
- The audit contains only actual incidents, if any.
- Git history contains meaningful atomic commits.
- Previous exercises remain unchanged.

**Verification:** Run npm test, npm run lint, npm run build and git status -sb.

**Commit:** `docs(ex3.1): finalize exercise documentation and verification`

### T10 Notes

- `npx vitest run`: 6 test files, 80 tests passed. `npm run lint`: no problems. `npm run build`: succeeded.
- The app works without WebMCP (manual search, "Not available" status). Native results and limitations are documented in `README.md`.
- No Exercise 3.1 commit touches files outside `LAB5/Exercise3.1`, so previous exercises are unchanged.
- `AI_FAILURE_AUDIT.md` is written by the student; this task does not add entries to it.

## Definition of Done

The exercise is complete when the application provides a functional manual evidence search, a read-only WebMCP tool, safe registration and cleanup, reproducible automated tests and honest browser verification documentation.

Native browser support is recorded separately from mocked integration tests. Any environment-related limitation must remain visible in the final documentation.

Planned file paths and verification commands may be refined as the implementation progresses.