
# Task Decomposition — Lab 5, Exercise 3.2

## Objective

Implement a consent-gated WebMCP tool that allows an AI
agent to request permission to send a support message.

Use React 19, modern CSS, lucide-react, automated tests,
and an accurate public llms.txt file.

## Environment

- OS: Windows
- Shell: PowerShell
- Editor: VS Code
- Node.js: v24.14.0
- npm: 11.9.0
- Git branch: main
- Exercise directory: Lab5/Exercise3.2
- Existing project rules: Project_rules.md
- Exercise 3.2 starts as a fresh React project.
- Exercise 3.1 and Exercise 2.2 must remain unchanged.

## Implementation Decisions

- Use React 19 and Vite.
- Use JavaScript and CSS Modules.
- Use Vitest and React Testing Library.
- Use lucide-react for interface icons.
- Use roomId and message as tool arguments.
- Validate all arguments before requesting consent.
- Keep consent, execution, and transport independently testable.
- Prevent overlapping message submissions.
- Use a labelled local demonstration adapter unless a
  compatible and authorized backend integration is verified.
- Never send a message without explicit user approval.
- Clearly distinguish native WebMCP from development mocks.

## WebMCP Compatibility Notes

The lecture and Sprint 3 examples use different experimental
WebMCP API contracts.

Current Chrome documentation describes document.modelContext,
registration cleanup through AbortSignal, and execution
cancellation through an execution signal.

Native requestUserInteraction support must not be assumed.

Use a testable consent adapter that preserves explicit human
approval. A development mock may reproduce the lecture's
client.requestUserInteraction contract.

Native integration must be verified separately in the browser.

References:

- https://developer.chrome.com/docs/ai/webmcp/updates
- https://webmachinelearning.github.io/webmcp/

## Development Workflow

1. Define the expected behavior.
2. Write a failing test where applicable.
3. Implement the minimum necessary code.
4. Run automated tests.
5. Perform manual verification when needed.
6. Refactor without changing the expected behavior.
7. Update the task status.
8. Review and commit only relevant changes.

## Task Status

| ID | Task | Status |
|---|---|---|
| T01 | Prepare project documentation | DONE |
| T02 | Initialize React and testing environment | DONE |
| T03 | Define structured input validation | DONE |
| T04 | Implement consent-gated execution | DONE |
| T05 | Implement messaging transport adapter | DONE |
| T06 | Implement WebMCP registration and cleanup | DONE |
| T07 | Implement accessible demonstration interface | DONE |
| T08 | Create agent discovery documentation | DONE |
| T09 | Verify security and integration behavior | DONE |
| T10 | Complete final verification and documentation | DONE |

---

## T01 — Prepare Project Documentation

Prerequisites: None.

Affected files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Expected behavior:
- Inspect the repository and development environment.
- Preserve the existing project rules.
- Review the current official WebMCP documentation.
- Establish the implementation plan before feature development.

Acceptance criteria:
- Environment details are recorded.
- Task decomposition is complete.
- The audit file exists.
- No unrelated exercise is modified.

Verification:
- git status -sb
- git diff --cached --check

Commit:
docs(ex3.2): prepare project rules and task plan

---

## T02 — Initialize React and Testing Environment

Prerequisites: T01.

Affected paths:
- package.json
- package-lock.json
- vite.config.js
- eslint.config.js
- index.html
- .gitignore
- src/

Expected behavior:
- Initialize a standalone React 19 application.
- Configure Vite, Vitest, React Testing Library, and ESLint.
- Install lucide-react.
- Configure CSS Modules.
- Preserve existing documentation.

Acceptance criteria:
- The development server starts.
- A basic smoke test passes.
- The production build succeeds.
- No legacy styling packages are introduced.

Verification:
- npm run dev
- npm run test
- npm run lint
- npm run build

Implementation notes:
- Tooling versions match Exercise 3.1 (React 19.3, Vite 7, Vitest 4, ESLint 9) so both WebMCP exercises use the same stack.
- Styling: CSS Modules (`*.module.css`), supported by Vite without extra packages, plus one global `src/index.css` for design tokens, focus outline and reduced motion. Tailwind is not installed; CSS Modules give scoped class names without a build plugin, which replaces the legacy styled-components approach.
- Icons: `lucide-react` 1.84 (peer dependency supports React 19). `styled-components` and `phosphor-react` are not installed.
- `src/main.jsx` renders inside `StrictMode` so lifecycle cleanup is exercised in development.

Results (observed 2026-12-01):
- `npx vitest run`: 1 test file, 1 test passed.
- `npm run lint`: no errors.
- `npm run build`: succeeded.
- `npm audit` during install: 0 vulnerabilities.

Status: DONE

Commit:
chore(ex3.2): initialize React 19 and testing environment

---

## T03 — Define Structured Input Validation

Prerequisites: T02.

Affected paths:
- src/tools/supportMessageSchema.js
- src/tools/supportMessageSchema.test.js

Expected behavior:
- Define the roomId and message input schema.
- Validate types, required fields, and length limits.
- Reject malformed input and unsupported fields.

Acceptance criteria:
- Valid arguments are accepted.
- Empty messages and invalid room IDs are rejected.
- Validation does not trigger consent or transport.

Edge cases:
- Missing fields
- Incorrect argument types
- Whitespace-only messages
- Excessively long input
- Unexpected properties

Verification:
- npm run test

Contract (implementation choices, not lecturer-mandated):
- `roomId`: string, trimmed, matches `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$` (1-64 characters). Same rule as the Exercise 2.2 Message model.
- `message`: string, trimmed, 1-2000 characters. Same limit as the Exercise 2.2 `text` field.
- Only `roomId` and `message` are accepted; any other field (for example `senderUid`, `senderName`, `role`, `authorTag`, `messageContent`) is rejected, so callers cannot assign identity or privilege.
- `validateSupportMessageInput` is pure and returns `{ ok: true, value }` with a frozen, trimmed payload or `{ ok: false, error }`. It never requests consent or calls the network.
- `supportMessageInputSchema` declares the same rules as JSON Schema for WebMCP agents; runtime validation remains the enforcement point.
- Instruction-like message text is treated as ordinary data.

Results (observed 2026-12-01):
- `npx vitest run`: 2 test files, 34 tests passed.
- `npm run lint`: no errors.

Status: DONE

Commit:
feat(ex3.2): define support message input validation

---

## T04 — Implement Consent-Gated Execution

Prerequisites: T03.

Affected paths:
- src/tools/sendSupportMessage.js
- src/tools/sendSupportMessage.test.js

Expected behavior:
- Validate arguments before requesting consent.
- Bind confirmation to the validated payload.
- Wait for explicit approval before executing the transport.
- Cancel safely on rejection, dismissal, or consent failure.

Acceptance criteria:
- Pending confirmation never triggers transport.
- Approval executes the validated request.
- Rejection never changes message data.
- Consent errors fail closed.
- Overlapping requests are rejected.
- Changed payloads cannot reuse an earlier approval.

Edge cases:
- Missing consent capability
- Unexpected confirmation result
- Aborted execution
- Repeated execution attempts
- Prompt injection inside message content

Verification:
- npm run test

Contract:
- `createSendSupportMessage({ requestConsent, transport })` returns `execute(input, { signal })`.
- Fixed order in code: validate -> reject overlap (`busy`) -> create a frozen request `{ requestId, roomId, message }` -> `requestConsent(request, { signal })` -> approval check -> `transport(request, { signal })`.
- Approval is accepted only as `{ approved: true, requestId }` matching the request that was shown. Rejection, dismissal (`undefined`), `null`, bare `true`, a string, a mismatched `requestId`, a thrown error or a missing `requestConsent` all return `cancelled` without calling the transport.
- The transport receives the same frozen object that was shown for approval, so an approved payload cannot be changed. Each execution gets a new `requestId`, so an earlier approval cannot be reused.
- An aborted signal before consent or after approval cancels without sending.
- Transport errors return `failed` with a message saying delivery is unknown; there is no automatic retry. Exactly-once delivery is not claimed.
- Results are returned (`invalid`, `busy`, `cancelled`, `failed`, `sent`), not thrown, so both the UI and a WebMCP agent receive readable feedback.

Results (observed 2026-12-01):
- `npx vitest run`: 3 test files, 55 tests passed.
- `npm run lint`: no errors.

Status: DONE

Commit:
feat(ex3.2): enforce human consent before message execution

---

## T05 — Implement Messaging Transport Adapter

Prerequisites: T04.

Affected paths:
- src/services/messageService.js
- src/services/messageService.test.js

Expected behavior:
- Inspect the existing Exercise 2.2 messaging contract.
- Reuse a compatible backend only if authorized integration
  can be verified without modifying Exercise 2.2.
- Otherwise, provide a clearly labelled local demo adapter.
- Report execution results accurately.

Acceptance criteria:
- Approved messages can reach the selected transport.
- Failed operations return understandable feedback.
- No automatic retry occurs after an ambiguous write failure.
- The adapter does not claim unsupported persistence,
  authorization, delivery guarantees, or rate limits.

Edge cases:
- Transport rejection
- Network failure simulation
- Duplicate submission attempts

Verification:
- npm run test

Decision:
- The Exercise 2.2 API was inspected and not used directly. `POST /api/messages` requires a Firebase ID token, which would require adding Firebase sign-in to this exercise (rebuilding Exercise 2.1), and the 2.2 server does not enable CORS for browser requests. Exercise 2.2 must stay unchanged, so a labelled local demo adapter is used instead.

Contract:
- `createMockTransport()` returns `{ kind: 'mock', label, send, getSnapshot, subscribe, simulateFailureOnce }`.
- `send(request, { signal })` waits a short simulated delay, then stores a frozen record `{ id, requestId, roomId, message, sentAt, transport: 'mock' }` in memory for this browser tab only.
- Repeated `send` calls with the same `requestId` return the stored record and do not create a duplicate.
- `simulateFailureOnce()` makes the next `send` reject without storing anything, for demonstrating failure handling.
- Aborting during the delay rejects and stores nothing.
- `subscribe` and `getSnapshot` (stable reference between changes) support `useSyncExternalStore` in the UI.
- The adapter performs no persistence, authorization, delivery guarantee or rate limiting, and its label says so.

Results (observed 2026-12-01):
- `npx vitest run`: 4 test files, 64 tests passed.
- `npm run lint`: no errors.
- Real network delivery: not applicable (mock adapter).

Status: DONE

Commit:
feat(ex3.2): add support message transport adapter

---

## T06 — Implement WebMCP Registration and Cleanup

Prerequisites: T04, T05.

Affected paths:
- src/hooks/useWebMCP.js
- src/hooks/useWebMCP.test.jsx
- src/webmcp/

Expected behavior:
- Detect the actual browser WebMCP capabilities.
- Register sendSupportMessage as a mutating tool.
- Use the supported registration and cleanup contract.
- Provide an explicitly labelled development mock.
- Preserve the consent gate in every execution mode.

Acceptance criteria:
- Registration succeeds in supported environments.
- Unsupported environments remain usable.
- Unmounting cleans up the registration.
- Pending confirmation is cancelled when appropriate.
- Strict Mode does not leave duplicate registrations.
- Execution uses current application callbacks.
- Mock results are not described as native verification.

Edge cases:
- Unsupported browser
- Registration failure
- Unmount during pending confirmation
- Asynchronous registration
- Strict Mode remounting

Verification:
- npm run test
- Manual browser capability inspection

Commit:
feat(ex3.2): register WebMCP tool with lifecycle cleanup

---

## T07 — Implement Accessible Demonstration Interface

Prerequisites: T04, T05, T06.

Affected paths:
- src/App.jsx
- src/App.module.css
- src/components/
- Related component tests

Expected behavior:
- Accept room ID and message input.
- Preview the exact operation before confirmation.
- Provide accessible approval and cancellation controls.
- Display pending, sent, cancelled, and failed states.
- Identify native and mock execution modes.

Acceptance criteria:
- Users can approve or reject a message.
- Keyboard navigation works.
- Escape or dialog dismissal cancels the request.
- Focus is managed correctly.
- Untrusted message content is rendered as text.
- The interface is responsive.
- lucide-react icons are used appropriately.

Verification:
- npm run test
- npm run lint
- Manual keyboard and responsive layout checks

Commit:
feat(ex3.2): build accessible consent demonstration UI

---

## T08 — Create Agent Discovery Documentation

Prerequisites: T06, T07.

Affected paths:
- public/llms.txt
- Related documentation tests

Expected behavior:
- Describe the actual application and available tools.
- Document the supported argument schema.
- Explain consent, authorization, and security policies.
- Describe the actual transport and rate-limit limitations.

Acceptance criteria:
- llms.txt is available at /llms.txt.
- All documented capabilities exist.
- No invented API endpoints or rate limits are included.
- No sensitive information is exposed.
- Mock limitations are clearly documented.

Verification:
- npm run build
- Check /llms.txt in development and production preview.

Commit:
docs(ex3.2): publish agent discovery and security policies

---

## T09 — Verify Security and Integration Behavior

Prerequisites: T03, T04, T05, T06, T07, T08.

Affected paths:
- Relevant automated test files
- Implementation files requiring verified fixes

Expected behavior:
- Verify the complete consent and execution workflow.
- Test untrusted input and execution failures.

Acceptance criteria:
- No message transport occurs before approval.
- Rejected and dismissed requests never send messages.
- Prompt injection cannot bypass the consent gate.
- Unsupported native APIs do not cause unsafe execution.
- Transport failures are handled safely.
- Repeated requests do not cause overlapping writes.
- Untrusted HTML is displayed safely as text.
- Registration cleanup works correctly.

Verification:
- npm run test
- npm run lint
- npm run build

Commit:
test(ex3.2): verify consent and WebMCP security behavior

---

## T10 — Complete Final Verification and Documentation

Prerequisites: T09.

Affected files:
- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, if updated by the student

Expected behavior:
- Perform the final browser demonstration.
- Record actual test and build results.
- Document implementation limitations.
- Prepare the relevant live defense explanation.

Acceptance criteria:
- Approval and rejection demonstrations work.
- Actual native support or lack of support is documented.
- Mock and real transport behavior are distinguished.
- All implemented features are documented accurately.
- All tasks are marked DONE.
- Relevant changes are committed.
- Unrelated exercises remain unchanged.

Verification:
- npm run test
- npm run lint
- npm run build
- git status -sb
- git log -10 --oneline

Commit:
docs(ex3.2): complete verification and defense notes

---

## Definition of Done

Exercise 3.2 is complete when the consent-gated tool,
structured input validation, registration lifecycle,
safe fallback, accessible interface, llms.txt, and
automated tests satisfy their acceptance criteria.

Native browser integration and mock verification must
be reported separately.

The student maintains the AI failure audit based only
on actual observed incidents.

---

## Implementation Notes (T06-T10)

### T06 — WebMCP registration and cleanup

- Files: `src/webmcp/supportMessageTool.js`, `src/hooks/useSupportMessageTool.js`, `src/hooks/useSupportMessageTool.test.jsx`, `src/test/mockModelContext.js` (test-only mock copied from Exercise 3.1).
- API: `document.modelContext.registerTool(tool, { signal })`; cleanup aborts the registration signal. This is the surface verified natively in Exercise 3.1 (WebMCP draft, 29 November 2026).
- Tool: `name: 'sendSupportMessage'`, `inputSchema` from T03, `annotations: { readOnlyHint: false, consequentialHint: true }`.
- The current draft has no `requestUserInteraction`. Consent is collected by the page's own dialog. If a client object provides `requestUserInteraction` (lecture contract), the dialog runs inside it (`withUserInteraction`). The consent gate in `createSendSupportMessage` applies in every mode.
- The executor gained an optional per-call `requestConsent`, so the form and the agent share one executor and one overlap guard.
- One registration per effect run with its own `AbortController`; Strict Mode leaves exactly one registration. The latest callbacks are read through a ref, so there are no stale closures and no re-registration on each render.
- Unmounting aborts the registration signal, which also cancels a pending approval (the execution signal combines the registration signal and the agent's signal through `AbortSignal.any`).
- Unsupported browsers: status `unsupported`, nothing registered, form still works. Registration errors expose only the error name.
- Agent results contain only `status`, `messageId`, `transport` or `error`.

### T07 — Accessible demonstration interface

- Files: `src/App.jsx`, `src/App.module.css`, `src/components/ConsentDialog.jsx`, `src/components/ConsentDialog.module.css`, `src/hooks/useConsentRequest.js`, `src/App.test.jsx`.
- The dialog (`role="alertdialog"`, `aria-modal`, labelled and described) shows the exact room ID and message as plain React text, says it is the page's own dialog rather than a native prompt, and shows a different heading for agent requests.
- Focus moves to Cancel when the dialog opens, Tab stays inside the dialog, Escape cancels, and focus returns to the submit button afterwards.
- The submit button uses `aria-disabled` while a request is pending (it stays focusable for focus return) and ignores clicks; the executor's `busy` guard is the real protection.
- Status area: pending, sent (labelled as local mock), cancelled, failed (delivery unknown) and invalid. Errors use `role="alert"`.
- Message history uses `useSyncExternalStore` on the mock transport, with no synchronising effect.
- A demo checkbox simulates one network failure.
- Icons from `lucide-react`; CSS Modules; responsive layout for narrow screens; visible focus outline.

### T08 — Agent discovery documentation

- File: `public/llms.txt`. It describes the page, the tool, the input schema, results, the consent policy, the mock transport, that no HTTP API is exposed, that no enforced rate limit exists, and that consent is not authorization and llms.txt is not a security control.
- `npm run build` copies it to `dist/llms.txt` (byte-identical, checked with `cmp`).

### T09 — Security and integration verification

- `src/llmsTxt.test.js` checks that llms.txt matches the real tool name, schema and limits, states the consent, mock and rate-limit facts, and contains no URLs or secret-looking assignments.
- Security behaviour covered across the suite: transport not called while consent is pending; called once for an approved valid request; never called for rejection, dismissal, non-strict approval values, mismatched `requestId`, consent errors or missing consent; overlapping requests return `busy`; changed payloads need new approval; abort before or after approval cancels; transport failures are reported without retry; injection-like text cannot bypass the gate (executor, App and agent tests); HTML-like messages render as text; registration cleanup, Strict Mode and remounting.

### Verification Results (observed 2026-12-01)

- `npx vitest run`: 6 test files, 87 tests passed.
- `npm run lint`: no errors.
- `npm run build`: succeeded; `dist/llms.txt` is present.

### Manual Browser Checks (observed 2026-12-01, Chrome, `npm run dev` on localhost:5176)

- Without the WebMCP testing flag, the page shows "WebMCP not available in this browser. The form below still works." and the mock adapter label.
- Approved path: a message to room `support` was approved in the page dialog and appeared under "Approved messages (local mock)" as `room-support`.
- Simulated failure: with "Simulate a network failure" checked and the request approved, the page showed "Sending failed. The message may or may not have been delivered and was not retried automatically. (Simulated network failure (mock).)", no new message was stored, and the typed message stayed in the field.

### Pending Manual Checks

- Native WebMCP invocation in Chrome with `chrome://flags/#enable-webmcp-testing` (approve and reject through `document.modelContext.executeTool`): PENDING.
- `/llms.txt` opened in the browser through `npm run dev` and `npm run preview`: PENDING (build output verified).
- Manual keyboard, focus and responsive layout check in a real browser: PENDING (covered by jsdom tests only).
- Real network delivery: not applicable; the transport is a labelled local mock.
