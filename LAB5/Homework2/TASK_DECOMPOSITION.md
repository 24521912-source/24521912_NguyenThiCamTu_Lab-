
# Task Decomposition

## Lab 5 Homework 2 - Agentic WebMCP Evidence & Chat Copilot

## Project Goal

Build a dual-interface application that allows human users and browser-native AI agents to review evidence, query telemetry, compare ban timelines, and safely stage community appeal drafts with explicit human consent.

## Development Workflow

- Complete one task at a time.
- Verify the acceptance criteria before committing.
- Create one atomic Conventional Commit per completed task.
- Preserve existing assignments and unrelated repository changes.
- Record genuine AI-generated failures in AI_FAILURE_AUDIT.md.
- Write README.md only once, during the final task.
- Update the task status after completing its verification.
- Adjust planned paths and commands when actual implementation requires it.

## Environment

- Operating system: Windows
- Editor: Visual Studio Code
- Terminal: PowerShell
- Node.js: v24.14.0
- npm: 11.9.0
- Git branch: main
- Working directory: LAB5/Homework2

## Planned Verification Commands

The following commands will be configured during application scaffolding:

- npm run lint
- npm run test
- npm run build

Use the actual configured scripts when verifying each task.

## Progress Overview

| Task | Description | Status |
| --- | --- | --- |
| T01 | Project initialization and task planning | DONE |
| T02 | Application scaffold and environment setup | done |
| T03 | Evidence data model and validation | done |
| T04 | Evidence REST API | done |
| T05 | Evidence review interface | done |
| T06 | Telemetry query tool | done |
| T07 | Ban timeline comparison tool | done |
| T08 | Appeal staging and consent workflow | done |
| T09 | WebMCP registration and lifecycle | done |
| T10 | Chat copilot and agent discovery | done |
| T11 | Integration, security and accessibility testing | done |
| T12 | Final documentation and demo | Pending |

## T01 - Project Initialization and Task Planning

Status: In Progress

Goal:
Establish the project rules, task plan, and AI failure audit structure.

Prerequisites:
- Existing Git repository.
- Node.js and npm installed.
- Homework2 working directory.

Relevant files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Implementation:
- Inspect the current environment.
- Preserve the existing project rules.
- Define meaningful development tasks.
- Create an empty AI failure audit structure.
- Leave README.md until the final task.

Acceptance criteria:
- Environment information is recorded.
- All three required planning documents exist.
- Tasks include acceptance criteria and verification steps.
- Unrelated repository changes are preserved.
- README.md has not been created.

Edge cases:
- Existing uncommitted changes outside Homework2.
- Existing user-written project rules.

Verification:
- Test-Path for all required documents.
- git status -sb
- git diff --check
- git diff --cached

Commit:
docs(homework2): initialize project rules and task plan

## T02 - Application Scaffold and Environment Setup

Status: Pending

Goal:
Create a minimal runnable application and development environment.

Prerequisites:
- T01 completed.

Planned paths:
- package.json
- package-lock.json
- index.html
- src/
- server/
- public/
- vite.config.js
- .gitignore

Implementation:
- Initialize React 19 and Vite.
- Configure Express 5 for the evidence API.
- Configure linting and automated testing.
- Establish development scripts.
- Verify current WebMCP documentation and browser API availability.
- Avoid unnecessary dependencies.
- Do not generate README.md.

Acceptance criteria:
- The frontend starts successfully.
- The backend health endpoint responds.
- The initial application renders.
- Lint, tests, and production build succeed.

Edge cases:
- Port conflicts.
- Native dependency installation failures.
- Unsupported WebMCP browser.

Verification:
- npm run dev
- npm run lint
- npm run test
- npm run build

Commit:
chore(homework2): scaffold application and development environment

## T03 - Evidence Data Model and Validation

Status: Pending

Goal:
Establish consistent evidence records and validation contracts.

Prerequisites:
- T02 completed.

Planned paths:
- server/data/
- server/services/
- src/domain/
- tests/

Implementation:
- Define evidence identifiers and data structures.
- Define telemetry fields and measurement units.
- Define timeline records with explicit timezone offsets.
- Inspect reusable evidence sources.
- Create clearly labeled synthetic fixtures where necessary.
- Validate missing and malformed data.
Implementation decisions:
- Use clearly labeled synthetic evidence fixtures.
- Store missing measurements as null.
- Use ISO timestamps with explicit timezone information.
- Match timeline events through stable event identifiers.
- Calculate FPS stability from frame intervals using a
  documented 2 ms tolerance.
- Keep evidence access read-only through a repository.
- Return independent copies of stored evidence records.
- Treat external provenance as a source classification,
  not automatic proof of authenticity.
- Defer database integration until justified by project requirements.

Acceptance criteria:
- Evidence records have stable identifiers.
- Telemetry measurements have explicit units.
- Synthetic data is clearly identified.
- Invalid records are rejected.
- Missing measurements are not fabricated.

Edge cases:
- Missing telemetry.
- Duplicate identifiers.
- Invalid timestamps.
- Incomplete evidence records.

Verification:
- Run evidence model and validation tests.
- npm run lint
- npm run test

Commit:
feat(homework2): define evidence data and validation contracts

## T04 - Evidence REST API

Status: Pending

Goal:
Provide safe and consistent read-only evidence endpoints.

Prerequisites:
- T03 completed.

Planned paths:
- server/routes/
- server/middleware/
- server/services/
- tests/

Implementation:
- Implement GET /api/v2/reels with pagination.
- Implement GET /api/v2/reels/:id/telemetry.
- Define and implement a timeline retrieval endpoint.
- Apply input validation and consistent error responses.
- Enforce the documented read-only rate-limit policy.
- Define the rate-limit identity and scope.
Implementation decisions:

- Implement GET /api/v2/reels with page and limit parameters.
- Return evidence summaries instead of complete records
  from the listing endpoint.
- Use a default page size of 10 and a maximum of 50.
- Implement GET /api/v2/reels/:id/telemetry.
- Implement GET /api/v2/reels/:id/timeline.
- Preserve source timestamps and missing measurements.
- Return structured JSON errors.
- Share a fixed-window rate limit of 100 requests per
  60 seconds between telemetry and timeline endpoints.
- Identify clients using the IP address observed by Express.
- Count invalid requests against the read quota.
- Keep rate-limit counters in memory.
- Do not trust client-provided forwarded IP headers.
- Prevent caching of evidence responses.
- Expose no evidence mutation endpoints.
- Defer derived timeline comparison until T07.

Acceptance criteria:
- Evidence can be retrieved through the API.
- Pagination returns consistent results.
- Unknown evidence returns an appropriate error.
- Both agent read operations follow the 100 requests per minute policy.
- Read operations do not mutate business state.

Edge cases:
- Invalid identifiers.
- Invalid pagination.
- Missing evidence.
- Rate-limit exhaustion and reset.
- Unexpected server errors.

Verification:
- Run API integration and rate-limit tests.
- npm run lint
- npm run test

Commit:
feat(homework2): implement evidence API and rate limiting

## T05 - Evidence Review Interface

Status: Pending

Goal:
Provide a usable human interface for browsing evidence.

Prerequisites:
- T04 completed.

Planned paths:
- src/components/
- src/services/
- src/hooks/
- src/styles/
- tests/

Implementation:
- Display available evidence records.
- Support evidence selection.
- Display telemetry and timeline information.
- Provide loading, empty, and error states.
- Cancel obsolete requests and prevent stale responses.
- Use accessible controls and responsive layouts.

Acceptance criteria:
- Users can browse and select evidence.
- Available evidence details are displayed accurately.
- Missing measurements are clearly identified.
- Network errors do not crash the application.
- The interface works without native WebMCP.

Edge cases:
- Empty evidence list.
- Rapid evidence selection.
- Failed requests.
- Small screens.
- Keyboard-only navigation.

Verification:
- Run component and request lifecycle tests.
- Manually verify evidence browsing.
- npm run lint
- npm run test

Commit:
feat(homework2): build accessible evidence review interface

## T06 - Telemetry Query Tool

Status: Pending

Goal:
Implement the queryEvidenceTelemetry tool contract.

Prerequisites:
- T04 and T05 completed.

Planned paths:
- src/agent/tools/queryEvidenceTelemetry.js
- src/agent/schemas/
- tests/

Implementation:
- Define a strict input schema.
- Validate reelId at runtime.
- Retrieve telemetry from the evidence service.
- Return structured measurements and units.
- Declare read-only tool metadata.
- Preserve the read-only rate-limit policy.

Acceptance criteria:
- Valid requests return structured telemetry.
- Invalid inputs and unknown reels are rejected.
- Missing telemetry is reported honestly.
- No appeal state is modified.

Edge cases:
- Unexpected input fields.
- Unknown reelId.
- Missing measurements.
- Network failures.
- Rate-limit exhaustion.

Verification:
- Run telemetry tool unit and integration tests.
- npm run lint
- npm run test

Commit:
feat(homework2): implement read-only telemetry query tool

## T07 - Ban Timeline Comparison Tool

Status: done

Goal:
Implement the compareBanTimeline tool contract.

Prerequisites:
- T06 completed.

Planned paths:
- src/agent/tools/compareBanTimeline.js
- src/domain/
- tests/

Implementation:
- Validate the input schema.
- Retrieve available timeline records.
- Define a deterministic timestamp comparison rule.
- Calculate time differences using explicit timezones.
- Return source timestamps, derived results, and limitations.
- Apply the read-only rate-limit policy.
Implementation decisions:

- Define the compareBanTimeline read-only tool.
- Reuse the shared strict reel input schema.
- Retrieve timeline records through the existing API client.
- Validate source timestamps and timeline records.
- Match events using exact event identifiers.
- Use Map-based lookup for efficient event matching.
- Calculate signed timestamp differences in milliseconds.
- Preserve original timestamps and timezone offsets.
- Distinguish complete, partial, unmatched,
  and unavailable comparison results.
- Return null when a comparison cannot be calculated.
- Preserve evidence provenance and limitations.
- Reuse the shared backend rate-limit policy.
- Avoid modifying evidence or appeal state.
- Test pure comparison logic independently.
- Test tool integration through the real Express application.
- Defer native WebMCP registration until T09.

Acceptance criteria:
- Comparable timestamps produce consistent results.
- Incomplete timelines return explicit limitations.
- Source records and derived values are distinguishable.
- Results do not claim guilt or innocence.
- No appeal state is modified.

Edge cases:
- Missing handcam timestamps.
- Missing ban-log timestamps.
- Invalid timezone values.
- Mismatched timeline records.
- Network errors and rate-limit exhaustion.

Verification:
- Run timeline comparison and rate-limit tests.
- npm run lint
- npm run test

Commit:
feat(homework2): implement read-only ban timeline comparison

## T08 - Appeal Staging and Consent Workflow

Status: done

Goal:
Implement draftCommunityAppeal with explicit human approval.

Prerequisites:
- T06 and T07 completed.

Planned paths:
- src/agent/tools/draftCommunityAppeal.js
- src/agent/schemas/
- src/state/
- src/components/
- tests/

Implementation:
- Define a strict verifiedData schema.
- Validate requests before asking for consent.
- Resolve evidence references against the trusted source.
- Integrate the browser interaction client.
- Stage only the explicitly approved payload.
- Keep staging local unless secure persistence is justified.
- Prevent duplicate and concurrent unintended mutations.

Acceptance criteria:
- Valid approved requests stage an appeal draft.
- Invalid requests never reach the approval stage.
- No staging occurs before approval.
- Cancellation and rejection leave drafts unchanged.
- Unavailable consent APIs fail closed.
- Appeals are never published automatically.

Edge cases:
- Malformed verifiedData.
- Unknown or unverified evidence.
- Repeated approval attempts.
- Concurrent tool calls.
- Interaction API errors.
- Malicious instruction-like content.

Verification:
- Run consent and mutation boundary tests.
- Verify cancellation and duplicate handling.
- npm run lint
- npm run test

Commit:
feat(homework2): implement consent-gated appeal staging

## T09 - WebMCP Registration and Lifecycle

Status: done

Goal:
Expose the three required browser-native WebMCP tools.

Prerequisites:
- T08 completed.
- Browser API contract checked against available documentation.

Planned paths:
- src/agent/webmcpRegistry.js
- src/hooks/
- src/App.jsx
- tests/

Implementation:
- Register exactly the three required named tools.
- Use the supported browser registration descriptor.
- Register tools through a React effect.
- Guard unsupported browser environments.
- Clean up registrations on unmount.
- Prevent duplicate registration and stale closures.
- Keep local test adapters separate from native functionality.
Implementation decisions:

- Register exactly three imperative WebMCP tools.
- Prefer document.modelContext when available.
- Support compatible legacy navigator model contexts.
- Convert logical tool metadata into browser descriptors.
- Declare read-only and untrusted-content annotations.
- Return structured execution results and errors.
- Use AbortController for registration lifecycle cleanup.
- Combine lifecycle and execution cancellation signals.
- Serialize asynchronous registration and cleanup operations.
- Roll back partial registration failures.
- Preserve unrelated tools in the browser registry.
- Register tools through a React lifecycle hook.
- Avoid unnecessary registrations when evidence selection changes.
- Share the existing appeal workflow with the WebMCP registry.
- Fail closed when the runtime lacks a consent client.
- Keep manual evidence review available without WebMCP.
- Distinguish mock runtime tests from native browser verification.

Acceptance criteria:
- Exactly three application tools are registered.
- Read-only and mutating metadata are correct.
- Unsupported browsers retain normal UI functionality.
- Unmounting removes registered tools.
- StrictMode and remounting do not create duplicates.

Edge cases:
- Missing navigator.modelContext.
- Partial API availability.
- Registration failures.
- Cleanup failures.
- StrictMode effect re-execution.

Verification:
- Run registry lifecycle tests.
- Verify native discovery where supported.
- npm run lint
- npm run test

Commit:
feat(homework2): register WebMCP tools with safe lifecycle management

## T10 - Chat Copilot and Agent Discovery

Status: Pending

Goal:
Complete the dual-interface experience and public agent directory.

Prerequisites:
- T09 completed.

Planned paths:
- src/components/
- src/state/
- public/llms.txt
- public/robots.txt
- tests/

Implementation:
- Create a usable chat copilot interface.
- Keep chat content separate from privileged execution.
- Connect approved actions to appeal staging.
- Display browser support and action status clearly.
- Create an accurate llms.txt agent directory.
- Configure robots.txt discovery restrictions.
- Document actual endpoints, schemas, rate limits, and consent policy.
Implementation decisions:

- Build a command-based local Chat Copilot.
- Use deterministic routing instead of an external LLM.
- Support explicit telemetry, timeline, and appeal commands.
- Reject unsupported commands and unexpected arguments.
- Reuse the existing WebMCP tool descriptors.
- Keep the local adapter separate from the native browser registry.
- Require explicit human approval for appeal staging.
- Share the existing appeal workflow across all interfaces.
- Prevent concurrent chat submissions.
- Support execution cancellation and component cleanup.
- Render untrusted messages and structured results as plain text.
- Keep a bounded in-memory conversation history.
- Publish llms.txt with actual tool and API contracts.
- Publish robots.txt with a restrictive crawler policy.
- Document rate limiting, consent, and evidence limitations.
- Treat discovery files as documentation, not authorization.
- Verify discovery files in both development and build outputs.

Acceptance criteria:
- Human users can review evidence and prepare drafts.
- Chat content cannot bypass validation or consent.
- Both public metadata files are served at their expected URLs.
- Agent directory contracts match actual implementation.
- No unimplemented endpoint is advertised.

Edge cases:
- Empty chat input.
- Malicious instructions in chat or evidence.
- Unsupported browser.
- Cancelled appeal approval.
- Incorrect metadata paths.

Verification:
- Run chat and metadata tests.
- Check /llms.txt and /robots.txt in the browser.
- npm run lint
- npm run test

Commit:
feat(homework2): complete chat copilot and agent discovery

## T11 - Integration, Security and Accessibility Testing

Status: done

Goal:
Verify the complete application against functional and safety requirements.

Prerequisites:
- T10 completed.

Planned paths:
- tests/
- src/
- server/

Implementation:
- Test complete evidence review workflows.
- Verify both read-only tool contracts.
- Verify approval and cancellation workflows.
- Test invalid inputs and adversarial content.
- Verify registration and cleanup.
- Test keyboard navigation and responsive layouts.
- Measure accessibility where tooling is available.
- Fix confirmed defects without weakening tests.
Implementation decisions:

- Add cross-system integration and security tests.
- Verify shared draft state across execution paths.
- Test concurrent mutations and consent bypass attempts.
- Verify cancellation during an approval interaction.
- Test rate-limit exhaustion before appeal approval.
- Reject inconsistent evidence responses.
- Verify the absence of backend mutation endpoints.
- Test the complete application component integration.
- Verify production build and preview API connectivity.
- Check responsive layouts at 375, 768, and 1280 pixels.
- Perform manual keyboard and accessibility checks.
- Measure Lighthouse accessibility scores.
- Distinguish automated tests from native browser verification.
- Record actual results and unresolved limitations.

Acceptance criteria:
- Configured automated tests pass.
- Lint and production build pass.
- Read operations cannot stage appeals.
- Failed approval cannot modify draft state.
- Normal UI works without WebMCP.
- Actual accessibility findings are recorded.
- Mock and native browser results are distinguished.

Edge cases:
- Network interruption.
- Rate-limit boundaries.
- Rapid user interaction.
- Repeated and concurrent mutation requests.
- Browser incompatibility.

Verification:
- npm run lint
- npm run test
- npm run build
- Manual browser testing.
- Keyboard and responsive testing.
- Lighthouse accessibility audit where available.

Commit:
test(homework2): verify integration security and accessibility

## T12 - Final Documentation and Demo

Status: Pending

Goal:
Prepare reproducible final documentation and a working demonstration.

Prerequisites:
- T11 completed.

Relevant files:
- README.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Implementation:
- Create and write README.md for the first and only time.
- Document project architecture and setup.
- Document actual API and WebMCP tool contracts.
- Include the required two-column code contract.
- Document verified test results and limitations.
- Prepare the dual-interface demonstration.
- Review the task plan and genuine audit entries.
- Prepare final submission and defense notes.

Acceptance criteria:
- README.md contains reproducible setup instructions.
- Documentation matches the implemented application.
- All completed tasks have updated statuses.
- AI failure audit entries remain user-authored.
- Verified and unverified results are clearly distinguished.
- The project is ready for demonstration.

Edge cases:
- Native WebMCP unavailable.
- Incomplete manual verification.
- Unsupported browser features.
- Synthetic evidence limitations.

Verification:
- npm run lint
- npm run test
- npm run build
- Review README.md against actual implementation.
- git diff --check
- git status -sb

Commit:
docs(homework2): finalize documentation and demonstration guide
