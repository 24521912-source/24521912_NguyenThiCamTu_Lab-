# Task Decomposition — Lab 6, Exercise 2.2

## Objective

Build a bounded automated QA agent that combines ToolLoopAgent, Gemini, Playwright MCP, Chrome DevTools MCP, and human-approved code modifications.

The exercise focuses on a small local application, reproducible QA findings, secure tool execution, and verifiable corrections.

## Starting State

- The existing parent Git repository is available.
- Node.js v24.14.0 and npm 11.9.0 are installed.
- Project_rules.md already exists.
- Exercise 2.2 has no application source code yet.
- Exercise 2.1 is available for inspection and possible reuse.
- Changes outside Exercise 2.2 must remain untouched.

## Task Overview

| ID | Task | Status |
|---|---|---|
| T01 | Project initialization and documentation | Done |
| T02 | Local QA fixture | Done |
| T03 | MCP client and security guard | Done |
| T04 | Playwright MCP integration | Done |
| T05 | Chrome DevTools MCP integration | Done |
| T06 | Secure patch and human approval | Done |
| T07 | Bounded ToolLoopAgent | Done |
| T08 | Gemini and Streamable HTTP integration | Done (live Gemini unverified) |
| T09 | End-to-end QA workflow and testing | Pending |
| T10 | Final verification and documentation | Pending |

## T01 — Project Initialization and Documentation

**Goal:** Establish an isolated TypeScript project with reproducible dependencies and development commands.

**Prerequisites:** Existing repository and supported Node.js installation.

**Affected paths:**

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- package.json
- package-lock.json
- tsconfig.json
- eslint.config.mjs
- vitest.config.ts
- .gitignore
- .env.example

**Acceptance criteria:**

- Existing project rules are preserved.
- Exercise 2.1 is inspected for reusable interfaces.
- Dependency versions and SDK compatibility are verified.
- TypeScript strict mode is enabled.
- Testing and linting commands are configured.
- Secrets and generated artifacts are excluded from Git.
- No nested Git repository is created.

**Verification:**

- `npm ls --depth=0`
- `npm run typecheck`
- `npm run lint`
- `git diff --check`

**Status:** Done

**Commit:** `chore(lab6-ex22): initialize QA agent project`

## T02 — Local QA Fixture

**Goal:** Create a controlled local application containing a reproducible accessibility defect.

**Prerequisites:** T01.

**Affected paths:**

- fixtures/
- src/fixture/
- tests/fixture.test.ts
- package.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The application runs on an approved loopback origin.
- A deliberately seeded unlabeled button can be inspected.
- The application does not require production credentials.
- Fixture behavior is covered by automated tests.
- Seeded defects are clearly identified as test fixtures.

**Verification:**

- `npm run fixture`
- `npm test`
- `npm run typecheck`

**Status:** Done

**Commit:** `feat(lab6-ex22): create controlled QA fixture`

## T03 — MCP Client and Security Guard

**Goal:** Establish secure MCP connections and controlled tool execution.

**Prerequisites:** T01, T02.

**Affected paths:**

- src/mcp/
- src/security/
- src/config/
- tests/mcp/
- tests/security/
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- MCP tools are discovered from actual server capabilities.
- Only explicitly allowed tools can be invoked.
- Tool arguments are validated.
- Browser navigation is restricted to approved origins.
- Tool output size and execution time are bounded.
- Connections and subprocesses are cleaned up.
- Exercise 2.1 audit capabilities are reused when compatible.
- Untrusted tool output cannot override host policies.

**Verification:**

- `npm test`
- `npm run typecheck`
- `npm run lint`

**Status:** Done

**Commit:** `feat(lab6-ex22): implement guarded MCP client`

## T04 — Playwright MCP Integration

**Goal:** Perform accessibility inspection using the actual Playwright MCP service.

**Prerequisites:** T02, T03.

**Affected paths:**

- src/mcp/playwright/
- src/audit/accessibility.ts
- tests/playwright/
- package.json
- package-lock.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The actual Playwright MCP service is connected.
- Advertised tools and schemas are inspected.
- Accessibility snapshots are collected from the local fixture.
- Missing accessible names and relevant semantic issues are detected.
- Unsupported or unsafe browser operations are rejected.
- Deterministic tests and live smoke checks are distinguished.

**Verification:**

- `npm run smoke:playwright`
- `npm test`
- `npm run typecheck`

**Status:** Done

**Commit:** `feat(lab6-ex22): integrate Playwright accessibility auditing`

## T05 — Chrome DevTools MCP Integration

**Goal:** Collect browser diagnostics using Chrome DevTools MCP.

**Prerequisites:** T02, T03.

**Affected paths:**

- src/mcp/devtools/
- src/audit/diagnostics.ts
- tests/devtools/
- package.json
- package-lock.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The actual Chrome DevTools MCP service is connected.
- Advertised diagnostic tools are discovered.
- Console errors and network diagnostics are collected.
- Available performance trace information is inspected.
- LCP and INP are reported only when supported by actual observations.
- Missing metrics are explicitly identified as unavailable.

**Verification:**

- `npm run smoke:devtools`
- `npm test`
- `npm run typecheck`

**Status:** Done

**Commit:** `feat(lab6-ex22): integrate Chrome DevTools diagnostics`

## T06 — Secure Patch and Human Approval

**Goal:** Implement a controlled patch mechanism that cannot modify files without explicit human approval.

**Prerequisites:** T02, T03.

**Affected paths:**

- src/approval/
- src/patch/
- tests/approval/
- tests/patch/
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- Patch proposals include a target path, exact diff, reason, and expected checks.
- Approval is bound to the exact patch and current file content hash.
- Only explicitly permitted fixture files can be modified.
- Path traversal and unsafe symbolic links are rejected.
- Missing, denied, cancelled, or stale approval prevents writes.
- Approved patches preserve unrelated user changes.
- Approval cannot be fabricated by the model.
- Each subsequent modification requires fresh approval.

**Verification:**

- `npm test`
- `npm run typecheck`
- `npm run lint`

**Status:** Done

**Commit:** `feat(lab6-ex22): enforce human-approved fixture patches`

## T07 — Bounded ToolLoopAgent

**Goal:** Implement a controlled agent loop for automated QA.

**Prerequisites:** T03, T04, T05, T06.

**Affected paths:**

- src/agent/
- src/tools/
- tests/agent/
- package.json
- package-lock.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The supported ToolLoopAgent API is used.
- The maximum step budget does not exceed 20.
- The host enforces bounded tool execution and wall-clock timeout.
- Cancellation and repeated invalid calls are handled.
- Tool arguments and results are validated.
- State-changing operations require human approval.
- Deterministic model adapters support reproducible tests.
- Termination and resource cleanup are verified.

**Verification:**

- `npm test`
- `npm run typecheck`
- `npm run lint`

**Status:** Done

**Commit:** `feat(lab6-ex22): implement bounded ToolLoopAgent`

## T08 — Gemini and Streamable HTTP Integration

**Goal:** Connect the QA agent to Gemini and demonstrate Streamable HTTP MCP communication.

**Prerequisites:** T03, T07.

**Affected paths:**

- src/providers/
- src/mcp/http/
- src/config/
- tests/providers/
- tests/mcp/
- .env.example
- package.json
- package-lock.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The supported @google/genai SDK is integrated.
- Model identifiers and provider configuration are explicit.
- API credentials remain server-side.
- Streamable HTTP MCP connections are supported.
- Remote endpoints are explicitly configured and validated.
- MCP tool calls remain subject to host security policies.
- Live integrations are tested when credentials and services are available.
- Unverified live integrations are documented honestly.

**Verification:**

- `npm test`
- `npm run typecheck`
- `npm run smoke:gemini`
- `npm run smoke:mcp-http`

**Status:** Done — adapter and Streamable HTTP verified (HTTP live on loopback); live Gemini call unverified because no API key is configured (`npm run smoke:gemini` reports SKIPPED).

**Commit:** `feat(lab6-ex22): integrate Gemini and Streamable HTTP MCP`

## T09 — End-to-End QA Workflow and Testing

**Goal:** Demonstrate the complete inspection, correction, and verification workflow.

**Prerequisites:** T01–T08.

**Affected paths:**

- src/workflow/
- src/index.ts
- tests/e2e/
- package.json
- TASK_DECOMPOSITION.md

**Acceptance criteria:**

- The QA runner inspects the controlled local application.
- Playwright MCP collects accessibility evidence.
- DevTools MCP collects browser diagnostics.
- The agent proposes a focused correction.
- Human approval is requested before modification.
- Approved corrections are applied securely.
- Accessibility checks are repeated after modification.
- Denied approval leaves the fixture unchanged.
- Timeout, step exhaustion, repeated failures, and cleanup are tested.
- Actual observations are separated from mocked results.

**Verification:**

- `npm run qa`
- `npm run test:e2e`
- `npm test`
- `npm run typecheck`
- `npm run lint`

**Status:** Pending

**Commit:** `feat(lab6-ex22): complete end-to-end QA workflow`

## T10 — Final Verification and Documentation

**Goal:** Finalize the exercise and document reproducible usage, security boundaries, and actual verification results.

**Prerequisites:** T01–T09.

**Affected paths:**

- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, only when genuine incidents require a user-authored update

**Acceptance criteria:**

- Installation and execution instructions are documented.
- MCP service configuration is explained.
- Approved origins and tool restrictions are documented.
- Step budget, timeout, and approval flow are explained.
- Actual test and smoke-check results are recorded.
- Unavailable services and unverified integrations are disclosed.
- Existing audit entries are preserved.
- No artificial failure incidents are created.
- All completed task statuses reflect actual verification.
- No credentials, generated artifacts, or unrelated changes are staged.

**Verification:**

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e`
- `git diff --check`
- `git status -sb`
- `git log -10 --oneline`

**Status:** Pending

**Commit:** `docs(lab6-ex22): finalize QA agent documentation`

## Verified Dependency Notes

Checked with `npm view` on 2026-12-14 and by reading the installed type declarations:

- `ai@7.1.5` exports `ToolLoopAgent`, `isStepCount` and the `toolApproval` setting exactly as named on the slide. Its default stop condition is `isStepCount(20)`; this project sets it explicitly.
- `@google/genai@3.9.0` is the Gemini SDK. `ai@7` consumes `LanguageModelV4` models, so Gemini is connected through a small adapter over `@google/genai` instead of a second provider SDK.
- `@modelcontextprotocol/sdk@1.32.2` provides the stdio and Streamable HTTP client transports (also the version `@google/genai` depends on).
- `@playwright/mcp@0.0.87` and `chrome-devtools-mcp@1.16.0` are the MCP servers.
- Toolchain mirrors Exercise 2.1: TypeScript 6.0, ESLint 10, typescript-eslint 8.75, Vitest 5.1.
- Exercise 2.1 currently contains only project configuration (no audit server source), so its audit server is not reused; bounded local fixtures are used instead.

## Definition of Done

The exercise is complete when the bounded QA workflow can inspect a controlled local application, collect meaningful MCP evidence, propose a correction, request explicit human approval, and verify the approved correction.

Every task must have its own verified commit. Mocked behavior must not be represented as a successful live integration. Any unavailable dependency or incomplete live verification must be clearly documented.

## Git Policy

- Commit each completed task separately.
- Use Conventional Commits.
- Stage only files belonging to Exercise 2.2.
- Preserve existing repository history.
- Never commit credentials or unrelated changes.
- Push only after explicit authorization.