# Agentic WebMCP Evidence & Chat Copilot

Lab 5 - Homework 2

## 1. Project Overview

This project is an educational evidence review application
that demonstrates how a website can expose its functionality
to browser-based AI agents through WebMCP.

Users can inspect evidence records, review telemetry
measurements, compare ban-log and handcam timestamps,
and prepare community appeal drafts.

The application provides three imperative WebMCP tools.
Two tools are read-only, while the appeal tool requires
explicit human approval before changing application state.

All bundled evidence is synthetic and intended for
demonstration purposes only.

## 2. Main Features

- Paginated evidence library.
- Evidence telemetry review.
- FPS stability calculation.
- Ban-log and handcam timeline comparison.
- Three imperative WebMCP tools.
- Human-in-the-Loop appeal staging.
- Shared in-memory draft state.
- Local command-based Chat Copilot.
- Strict input and response validation.
- Shared read API rate limiting.
- Request cancellation and stale response protection.
- WebMCP registration lifecycle management.
- Agent discovery through llms.txt and robots.txt.
- Responsive and keyboard-accessible interface.
- Automated unit, integration, and security tests.

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Build tool | Vite 8 |
| Backend | Express 5 |
| Runtime | Node.js |
| Styling | CSS |
| Evidence storage | In-memory repository |
| Application state | React state and shared external store |
| Agent integration | Browser WebMCP API |
| Local copilot | Deterministic command routing |
| Testing | Vitest |
| Component testing | React Testing Library |
| API testing | Supertest |
| Code quality | ESLint |
| Version control | Git |

The project does not require a database, external LLM,
or external API key.

## 4. Prerequisites

Before running the application, make sure the following
tools are installed:

- Node.js 22.12.0 or later, compatible with Vite 8.
- npm.
- Git.
- A modern web browser.

A WebMCP-compatible browser runtime is required for
native browser agent integration.

Manual evidence review and the local Chat Copilot
remain available without native WebMCP support.

## 5. Installation and Development

Open a terminal in the Homework2 directory.

Install dependencies:

```bash
npm ci
```

Start the Express backend in the first terminal:

```bash
npm run dev:api
```

The backend listens at:

http://127.0.0.1:3012

Start the frontend in a second terminal:

```bash
npm run dev
```

Open the application:

http://127.0.0.1:5176

The Vite development server proxies API requests
to the Express backend.

Both servers must be running for the evidence
review features to work correctly.

## 6. Production Build and Preview

Create a production build:

```bash
npm run build
```

The generated files are stored in the dist directory.

Start the backend:

```bash
npm run start:api
```

If the development backend is already running on port 3012,
do not start another backend instance.

Start the frontend preview server in another terminal:

```bash
npm run preview
```

Open:

http://127.0.0.1:4176

The preview server is used to verify the local production
build. It is not intended to serve as a complete
production hosting environment.

## 7. Project Structure

```text
Homework2/
├── public/
│   ├── llms.txt
│   └── robots.txt
├── server/
│   ├── data/
│   │   └── evidenceFixtures.js
│   ├── middleware/
│   │   └── readRateLimiter.js
│   ├── routes/
│   │   └── evidenceRoutes.js
│   ├── services/
│   │   └── evidenceRepository.js
│   ├── app.js
│   └── index.js
├── src/
│   ├── agent/
│   │   ├── schemas/
│   │   │   ├── appealContract.js
│   │   │   └── readToolContract.js
│   │   ├── tools/
│   │   │   ├── queryEvidenceTelemetry.js
│   │   │   ├── compareBanTimeline.js
│   │   │   └── draftCommunityAppeal.js
│   │   ├── localCopilot.js
│   │   └── webmcpRegistry.js
│   ├── components/
│   │   ├── EvidenceLibrary.jsx
│   │   ├── EvidenceDetails.jsx
│   │   ├── AppealPanel.jsx
│   │   ├── ChatCopilot.jsx
│   │   ├── appeal.css
│   │   └── copilot.css
│   ├── domain/
│   │   ├── evidence.js
│   │   └── timelineComparison.js
│   ├── hooks/
│   │   ├── useResource.js
│   │   └── useWebMcp.js
│   ├── services/
│   │   └── evidenceApi.js
│   ├── state/
│   │   └── appealWorkflow.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── tests/
├── .gitignore
├── AI_FAILURE_AUDIT.md
├── Project_rules.md
├── TASK_DECOMPOSITION.md
├── README.md
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## 8. System Architecture

The application separates presentation, domain logic,
agent execution, and data access.

```mermaid
flowchart TD
    UI[Human Interface]
    CHAT[Local Chat Copilot]
    AGENT[Native Browser Agent]

    REGISTRY[WebMCP Tool Descriptors]

    T1[queryEvidenceTelemetry]
    T2[compareBanTimeline]
    T3[draftCommunityAppeal]

    WORKFLOW[Appeal Workflow]
    CONSENT{Explicit Human Approval}
    STORE[Local Draft Store]

    CLIENT[Evidence API Client]
    API[Express REST API]
    LIMIT[Shared Read Rate Limiter]
    REPO[Evidence Repository]
    DATA[Synthetic Evidence Fixtures]

    CHAT --> REGISTRY
    AGENT --> REGISTRY

    REGISTRY --> T1
    REGISTRY --> T2
    REGISTRY --> T3

    UI --> CLIENT
    UI --> WORKFLOW

    T1 --> CLIENT
    T2 --> CLIENT
    T3 --> WORKFLOW

    WORKFLOW --> T1
    WORKFLOW --> T2
    WORKFLOW --> CONSENT

    CONSENT -->|Approved| STORE
    CONSENT -->|Rejected or cancelled| STOP[No Mutation]

    STORE --> UI

    CLIENT --> API
    API --> LIMIT
    LIMIT --> REPO
    API -->|Listing| REPO
    REPO --> DATA
```

The local Chat Copilot and native WebMCP integration
reuse the same tool descriptors and handlers.

The human interface, local Copilot, and compatible
browser agents share one appeal workflow and draft store.

## 9. Evidence Data

The application includes three synthetic evidence records.

| Evidence | Telemetry | Timeline |
|---|---|---|
| reel-001 | Complete | Matching events |
| reel-002 | Partially available | Unmatched events |
| reel-003 | Unavailable | Empty sources |

Expected demonstration results:

| Evidence | FPS Stability | Vertical Recoil | Desynchronization |
|---|---:|---:|---:|
| reel-001 | 75% | 2.4 degrees | 18 ms |
| reel-002 | 100% | Unavailable | 12 ms |
| reel-003 | Unavailable | Unavailable | Unavailable |

Missing measurements are represented by null rather than
zero or invented values.

### FPS Stability

FPS stability is calculated using a project-defined
frame interval tolerance of 2 milliseconds.

The target frame interval is:

```text
Target frame interval = 1000 / Target FPS
```

A frame sample is considered stable when its difference
from the target interval is within the defined tolerance.

```text
FPS stability (%) =
    Stable samples / Total samples * 100
```

This metric is a demonstration-specific calculation,
not a standardized measure of cheating or player behavior.

### Timeline Comparison

Timeline events are matched using exact event identifiers.

The signed time difference is calculated as:

```text
Difference = Handcam timestamp - Ban-log timestamp
```

The result is expressed in milliseconds.

Original timestamps and timezone offsets are preserved.

For reel-001, the demonstration difference is +250 ms.

Events without a matching identifier do not receive
a calculated difference.

Neither telemetry measurements nor timestamp differences
establish guilt or innocence.

## 10. REST API

All backend evidence endpoints are read-only.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/v2/health | Service health |
| GET | /api/v2/reels | Paginated evidence listing |
| GET | /api/v2/reels/:id/telemetry | Evidence telemetry |
| GET | /api/v2/reels/:id/timeline | Source timeline records |

### Pagination

Example:

```text
GET /api/v2/reels?page=1&limit=10
```

Rules:

- The default page is 1.
- The default page size is 10.
- The maximum page size is 50.
- Invalid and unexpected query parameters are rejected.
- Pages beyond the available records return an empty list.

### Error Responses

The API returns structured JSON errors.

Example:

```json
{
  "error": {
    "code": "EVIDENCE_NOT_FOUND",
    "message": "The requested evidence does not exist."
  }
}
```

Common HTTP status codes:

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 400 | Invalid input |
| 404 | Resource or endpoint not found |
| 429 | Read rate limit exceeded |
| 500 | Unexpected server error |

No backend endpoint is provided for publishing,
sending, or staging community appeals.

## 11. WebMCP Tools

The application defines exactly three imperative tools.

### 11.1 queryEvidenceTelemetry

Permission: read-only.

Input:

```json
{
  "reelId": "reel-001"
}
```

The tool retrieves telemetry from the existing REST API
and validates the returned measurements, units,
provenance, limitations, and FPS stability calculation.

The result contains:

- Reel identifier.
- Data provenance.
- Source telemetry measurements.
- Derived FPS stability.
- Measurement units.
- Calculation tolerance.
- Evidence limitations.

The tool does not modify evidence or draft state.

### 11.2 compareBanTimeline

Permission: read-only.

Input:

```json
{
  "reelId": "reel-001"
}
```

The tool retrieves source timeline records and matches
events by exact event identifiers.

Comparison results include:

- Original ban-log timestamps.
- Original handcam timestamps.
- Signed time differences.
- Absolute time differences.
- Matching status.
- Unmatched events.
- Data provenance and limitations.

Overall comparison status may be:

- complete
- partial
- unmatched
- unavailable

A complete comparison means that all available event IDs
have matching records. It does not prove authenticity
or establish guilt or innocence.

### 11.3 draftCommunityAppeal

Permission: mutating, explicit human consent required.

Input:

```json
{
  "reelId": "reel-001",
  "verifiedData": {
    "includeTelemetry": true,
    "timelineEventIds": ["event-001"]
  }
}
```

The tool accepts evidence references instead of trusting
measurement values supplied by an agent.

The application validates the input, retrieves evidence,
and prepares an immutable draft candidate.

Human approval is required before the candidate can
be staged in the shared local draft store.

Supported result statuses:

| Status | Meaning |
|---|---|
| staged | A new approved draft was staged |
| already-staged | An identical draft already exists |
| cancelled | Approval was not granted |

The tool never automatically publishes, submits,
sends, or endorses an appeal.

All generated appeal drafts are labeled as synthetic
demonstration content.

## 12. Human-in-the-Loop Workflow

```mermaid
flowchart TD
    A[Appeal Request] --> B{Valid Input?}

    B -->|No| X[Reject Request]
    B -->|Yes| C[Resolve Evidence References]

    C --> D{Evidence Available and Valid?}

    D -->|No| X
    D -->|Yes| E[Prepare Immutable Candidate]

    E --> F{Already Staged?}

    F -->|Yes| G[Return Existing Draft]
    F -->|No| H[Request Human Approval]

    H --> I{Explicit Approval?}

    I -->|No| J[No Mutation]
    I -->|Yes| K{Execution Still Active?}

    K -->|No| J
    K -->|Yes| L[Stage Local Draft]
```

Agent-initiated appeal requests require a compatible
requestUserInteraction client.

The exact draft text is presented through the application's
confirmation mechanism before staging.

The workflow rejects:

- Unexpected input fields.
- Client-provided measurements.
- Client-provided approval flags.
- Unknown evidence records.
- Unavailable telemetry.
- Unmatched timeline references.
- Unverified external evidence.
- Concurrent mutation requests.

Cancellation, rejection, unavailable consent, and
interaction errors must not create a new draft.

The application does not expose a public method that
directly stages an unapproved draft.

## 13. WebMCP Registration and Lifecycle

The WebMCP registry is implemented in:

```text
src/agent/webmcpRegistry.js
```

The React lifecycle hook is implemented in:

```text
src/hooks/useWebMcp.js
```

The registry detects available browser Model Context APIs,
creates tool descriptors, and registers the three tools.

The application prefers document.modelContext and also
contains compatibility logic for legacy navigator-based
registries.

Tool annotations declare the read-only behavior of
each tool and identify potentially untrusted content.

Registration uses lifecycle cancellation and compatible
cleanup mechanisms to remove application-owned tools.

The registry also handles partial registration failures
and serializes asynchronous registration operations.

The application does not register tools again simply
because a different evidence record is selected.

### Browser Compatibility

Native WebMCP support depends on the browser version,
available API features, and runtime configuration.

The current implementation requires a compatible
requestUserInteraction client for agent-initiated
appeal staging.

When that consent capability is unavailable,
the mutation tool fails closed with CONSENT_UNAVAILABLE.

Registration success alone does not establish successful
native Human-in-the-Loop execution.

If native WebMCP is unavailable, manual evidence review
and the local Chat Copilot remain usable.

## 14. Local Chat Copilot

The local Chat Copilot is a deterministic command-based
demonstration of tool orchestration.

It is not an external language model or a replacement
for a native browser AI agent.

Supported commands:

| Command | Action |
|---|---|
| help | Show available commands |
| telemetry reel-001 | Retrieve telemetry |
| timeline reel-001 | Compare timeline records |
| show telemetry for reel-001 | Retrieve telemetry |
| compare timeline for reel-001 | Compare timeline records |
| appeal reel-001 telemetry | Prepare a telemetry appeal draft |
| appeal reel-001 timeline event-001 | Prepare a timeline appeal draft |
| appeal reel-001 telemetry timeline event-001 | Prepare a combined appeal draft |

The local adapter reuses the existing WebMCP tool
descriptors and the same consent workflow.

It never grants approval automatically.

The interface supports structured results, cancellation,
bounded conversation history, and clear-chat functionality.

Clearing the conversation does not delete staged drafts.

## 15. Security and Validation

### Input Validation

JSON schemas describe the allowed tool inputs.

Runtime validation independently checks actual values
before executing business logic.

Unexpected fields, malformed identifiers, and unsupported
commands are rejected.

### Read-Only Boundaries

Both read-only tools use HTTP GET requests.

The evidence repository exposes no mutation methods,
and the backend does not provide evidence write endpoints.

### Consent Enforcement

An approval flag supplied in tool input is not trusted.

The appeal workflow requires actual user interaction and
explicit approval before staging a new draft.

The candidate is prepared and frozen before the approval
interaction to prevent changes to the approved payload.

Duplicate candidates reuse existing staged drafts.

Concurrent appeal requests are rejected.

### Rate Limiting

Telemetry and timeline API requests share a quota of
100 requests per 60-second fixed window.

The quota is scoped to the client IP observed by Express
within one backend process.

Requests from the human interface and agent tools share
the same quota.

Requests reaching the protected route middleware consume
the quota even when the reel identifier is invalid.

Health and evidence listing requests are excluded.

When the quota is exhausted, the backend returns HTTP 429
with Retry-After information.

Rate-limit counters are stored in memory.

Client-provided forwarded IP headers are not trusted.

### Untrusted Content

Evidence descriptions, chat messages, and tool results
are treated as data rather than executable instructions.

The application does not use eval or render arbitrary
untrusted HTML.

The local command parser only accepts explicitly
supported command structures.

These controls reduce injection risks within the
application's defined execution paths. They do not
constitute a general-purpose security sandbox.

## 16. Agent Discovery

The following discovery files are provided:

```text
public/llms.txt
public/robots.txt
```

Development URLs:

- http://127.0.0.1:5176/llms.txt
- http://127.0.0.1:5176/robots.txt

Production preview URLs:

- http://127.0.0.1:4176/llms.txt
- http://127.0.0.1:4176/robots.txt

llms.txt describes the available tools, API endpoints,
input and output contracts, rate limits, consent
requirements, and application limitations.

robots.txt provides a restrictive crawler policy.

Discovery files do not replace authentication,
authorization, runtime validation, or rate limiting.

## 17. Code Contracts

| Code implementation | Expected behavior or invariant |
|---|---|
| evidence.js | Reject invalid evidence identifiers, timestamps, measurements, and record structures. |
| calculateFpsStabilityPercent() | Calculate stability from frame interval samples using the documented tolerance; preserve unavailable data as null. |
| evidenceRepository.js | Return independent copies of evidence records and expose no mutation methods. |
| evidenceRoutes.js | Provide read-only API endpoints with validated pagination and structured errors. |
| readRateLimiter.js | Enforce a shared 100-request quota and reset it after the configured fixed window. |
| evidenceApi.js | Centralize HTTP requests, propagate abort signals, and preserve structured API errors. |
| useResource.js | Cancel obsolete requests and prevent stale responses from updating component state. |
| timelineComparison.js | Match exact event IDs, preserve original timestamps, and calculate signed differences without modifying source data. |
| readToolContract.js | Accept only the permitted reelId input and validate evidence response envelopes. |
| queryEvidenceTelemetry.js | Retrieve and validate telemetry without changing evidence or appeal state. |
| compareBanTimeline.js | Return structured timeline comparisons without changing application state. |
| appealContract.js | Reject malformed evidence references, duplicate event IDs, forged approval fields, and client-supplied measurements. |
| draftCommunityAppeal.js | Delegate mutation requests to the consent-enforced workflow. |
| appealWorkflow.js | Resolve evidence before approval, stage only approved candidates, and prevent duplicate or concurrent mutations. |
| webmcpRegistry.js | Register the three application tools, preserve unrelated tools, and manage lifecycle cancellation and cleanup. |
| useWebMcp.js | Connect tool registration to the React component lifecycle. |
| localCopilot.js | Route supported commands to existing tools without bypassing validation or consent. |
| EvidenceLibrary.jsx | Present accessible evidence selection and pagination controls. |
| EvidenceDetails.jsx | Present telemetry, source timestamps, limitations, and unavailable states. |
| AppealPanel.jsx | Display the shared draft state and submit human-initiated requests through the workflow. |
| ChatCopilot.jsx | Display untrusted content as text and manage conversation execution and cancellation. |
| App.jsx | Share one appeal workflow between the human interface, local Copilot, and WebMCP integration. |
| llms.txt | Document actual tools, API contracts, policies, and limitations. |
| robots.txt | Communicate crawler restrictions without acting as access control. |

## 18. Testing

Run code quality checks:

```bash
npm run lint
```

Run the automated test suite:

```bash
npm run test
```

Run production build verification:

```bash
npm run build
```

The planned test suite contains the following coverage:

| Test area | Test cases |
|---|---:|
| Evidence validation | 24 |
| Evidence repository | 9 |
| Backend health | 3 |
| Evidence REST API | 29 |
| Read rate limiter | 12 |
| Application UI | 11 |
| Evidence API client | 9 |
| Telemetry query tool | 28 |
| Timeline comparison | 9 |
| Ban timeline tool | 22 |
| Appeal workflow and consent | 32 |
| Appeal Panel | 4 |
| WebMCP registry | 15 |
| React lifecycle | 3 |
| Local Copilot | 23 |
| Chat Copilot UI | 5 |
| Agent discovery | 3 |
| Integration and security | 8 |
| Full application integration | 3 |
| Total planned tests | 252 |

The actual verification results, including any differences
from the planned test count, are recorded in the T11
section of TASK_DECOMPOSITION.md.

Automated tests cover validation, error handling,
rate-limit boundaries, consent, cancellation,
duplicate protection, and application integration.

Mock browser runtime tests are distinguished from
native WebMCP verification.

## 19. Accessibility and Responsive Design

The application uses semantic HTML elements, accessible
form labels, keyboard-operable controls, and visible
focus indicators.

The layout adapts to mobile, tablet, and desktop screens.

Project verification targets include:

- Responsive widths of 375, 768, and 1280 pixels.
- No unintended horizontal overflow.
- Keyboard navigation without focus traps.
- A minimum 4.5:1 contrast ratio for normal text.
- A 44 by 44 pixel interactive target objective.
- Reduced-motion support.
- Lighthouse Accessibility scores of at least 95.

Actual manual verification and Lighthouse results
are recorded in TASK_DECOMPOSITION.md.

Automated accessibility scores do not establish
complete WCAG compliance.

## 20. Demonstration Guide

1. Start the backend and frontend.
2. Open the evidence review workspace.
3. Select reel-001 and inspect complete telemetry.
4. Select reel-002 and inspect unavailable measurements.
5. Select reel-003 and inspect empty states.
6. Open Chat Copilot and execute a telemetry command.
7. Execute a timeline comparison command.
8. Request an appeal draft using reel-001.
9. Inspect the confirmation message and approve the draft.
10. Verify that the draft appears in the shared store.
11. Request a different appeal draft and cancel it.
12. Verify that the number of staged drafts remains unchanged.
13. Repeat the original request to demonstrate duplicate protection.
14. Submit an invalid command containing an approval flag.
15. Verify that no additional draft is created.
16. Inspect llms.txt and robots.txt.
17. Demonstrate native WebMCP discovery when the browser supports it.
18. Explain any native runtime or consent compatibility limitations.

## 21. Known Limitations

- All bundled evidence is synthetic.
- The local Chat Copilot supports predefined commands,
  not unrestricted natural-language conversations.
- Native WebMCP support depends on browser compatibility.
- Native appeal staging requires a compatible consent client.
- Unresponsive consent interactions may keep a request
  pending until the interaction settles.
- Evidence authenticity is not independently established.
- External evidence is not accepted for appeal staging
  without an appropriate verification mechanism.
- Drafts and conversation history are stored in memory.
- Reloading the application resets local draft and chat state.
- Rate limiting is scoped to a single backend process.
- The project does not implement production authentication,
  distributed storage, or production deployment infrastructure.
- The application does not publish or submit real appeals.

## 22. Development Process

The project was implemented incrementally using
task-based development and conventional Git commits.

Each task includes implementation, verification,
and documentation of relevant decisions.

The development records are available in:

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

AI-generated code was manually reviewed, executed,
tested, and corrected when necessary.

The failure audit records observed issues, root causes,
manual corrections, and actual verification results.

## 23. Conclusion

This project demonstrates how an evidence review
application can expose structured tools to agents
while maintaining explicit validation and consent boundaries.

The separation between read-only operations and
human-approved mutations is the main design principle.

The application provides a reproducible local environment
for demonstrating WebMCP integration, tool orchestration,
Human-in-the-Loop workflows, and responsible handling
of synthetic evidence.