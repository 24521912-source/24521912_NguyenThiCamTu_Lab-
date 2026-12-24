Task Decomposition: Remote MCP PR Reviewer (Lab 6, Bonus Homework 3)

Plan status: Draft v0, written before the repository check. File paths, npm scripts and HW2 reuse will be confirmed afterwards.

Paths are relative to the assignment folder, except .github/, which must be at the Git repository root.

Design decisions
ID	Decision
D1	MCP TypeScript SDK v2 (@modelcontextprotocol/server), createMcpHandler, Zod 4. Modern 2026-07-28 requests are served per request. Stateless 2025-era fallback stays enabled until T05 shows which era Gemini uses.
D2	2026-07-28 has no initialize handshake. It uses server/discover, per-request metadata and the Mcp-Method / Mcp-Name headers. initialize is tested only through the legacy fallback.
D3	The MCP server stays stateless. Tools load evidence by validated run ID and head SHA from one allowlisted repository, using a server-side read-only GitHub token. The model never receives that token.
D4	Gemini uses interactions.create with an mcp_server tool and allowed_tools. Candidate model: gemini-3.8-flash, confirmed in T05.
D5	Three trust zones: untrusted evidence job (no secrets), trusted synthesis job (Gemini key and MCP token), publisher job (pull-requests: write only).
Open risks
ID	Risk	Resolved in
R1	Gemini calls the MCP server from Google's side and may not send or forward Origin, which the contract requires. The check will not be relaxed silently.	T05
R2	The installed @google/genai version may differ from the documented remote MCP support.	T05
R3	A public HTTPS host is needed for real verification.	T05 (temporary), T13 (deployed)
R4	workflow_run workflows run only from the default branch.	T12
Tasks
T01: Project scaffold and working rules
Status: Completed
Verification notes: Repository check done. HW2 toolchain versions reused. eslint, tsc, vitest (1 test) and build passed on Node 24.14.0.
Objective: Create a strict TypeScript project with lint, test and build scripts.
Files: package.json, package-lock.json, tsconfig.json, eslint.config.js, vitest.config.ts, .gitignore, .env.example, src/index.ts, tests/smoke.test.ts, project documents
Prerequisites: Repository check
Acceptance: TypeScript strict is on; all scripts succeed; .env is ignored; no nested Git repository.
Verify: npm run lint; npm run typecheck; npm test; npm run build
Commit: chore(reviewer): scaffold strict TypeScript project
T02: Schemas, limits and redaction
Status: Completed
Verification notes: schemas.test.ts and redact.test.ts pass (26 tests); typecheck and lint pass. Redaction is pattern-based and runs in the schemas, so the trusted side cleans artifact text again.
Objective: Define bounded Zod schemas for evidence and findings, plus secret redaction.
Files: src/schemas/evidence.ts, src/schemas/finding.ts, src/security/redact.ts, src/security/limits.ts, tests/schemas.test.ts, tests/redact.test.ts
Prerequisites: T01
Acceptance: Oversized, unknown or malformed data is rejected; secret-like fixtures are redacted; findings have a deterministic shape.
Verify: npm test; npm run typecheck
Commit: feat(reviewer): add bounded evidence schemas and redaction
T03: Stateless Streamable HTTP MCP endpoint
Status: Completed
Verification notes: mcp-protocol.test.ts passes (10 tests) with the real SDK client over HTTP in both eras; typecheck, lint and build pass and the compiled server starts. The SDK itself rejects contradicting Mcp-Method and version headers (-32020) and unsupported versions (-32022).
Objective: Serve POST /mcp with one read-only fixture tool.
Files: src/mcp/server.ts, src/http/app.ts, src/index.ts, tests/mcp-protocol.test.ts
Prerequisites: T02
Acceptance: Discovery, tool listing and calls work; legacy initialization works; unsupported versions, header/body mismatches and malformed JSON return safe errors; no session ID is issued.
Verify: npm test -- tests/mcp-protocol.test.ts; npm run build
Commit: feat(mcp): serve stateless Streamable HTTP endpoint
T04: Endpoint security
Status: Completed
Verification notes: http-security.test.ts passes (20 tests); typecheck, lint and build pass. The SDK originValidation() accepts a missing Origin, so src/http/security.ts implements the stricter check. On a timeout, 2026-07-28 callers get 504; a 2025-era reply is already streaming, so its connection is dropped.
Objective: Enforce Origin, Host, authentication, size and time limits.
Files: src/config.ts, src/http/security.ts, src/http/app.ts, .env.example, tests/http-security.test.ts
Prerequisites: T03
Acceptance: Missing or wrong Origin returns 403; bad Host is rejected; missing or wrong token returns 401; oversized bodies and slow requests fail safely; startup fails without required configuration.
Verify: npm test -- tests/http-security.test.ts
Commit: feat(mcp): enforce origin, host and token checks
T05: Gemini and remote MCP compatibility gate
Status: Blocked (live check)
Verification notes: Blocked: no Gemini API key and no public HTTPS tunnel on this machine. The smoke script and the documented SDK facts are ready; npm run smoke:gemini stops at the missing key. No live call was made, so R1 and R2 are still open.
Objective: Prove the real Gemini-to-MCP path before building on it.
Files: scripts/gemini-smoke.ts, docs/compatibility.md, package.json, package-lock.json
Prerequisites: T04, a Gemini API key in local .env, a temporary HTTPS tunnel
Acceptance: Record the installed SDK exports, model ID, protocol version received, whether Origin arrives and the tool call result. If R1 or R2 fails, stop and get approval for a supported alternative.
Verify: npm run smoke:gemini (real provider call)
Commit: test(gemini): verify remote MCP compatibility
T06: Disposable preview environment
Status: Completed
Verification notes: 2026-12-24: the image builds, and the container answers 200 and 404 with the user, capability, CPU, memory and process limits from preview.ps1, on port 4183. The full run passed in GitHub Actions through preview.sh (https://github.com/24521912-source/24521912_NguyenThiCamTu_Lab-/actions/runs/51623222576). A preview.ps1 run that failed on a used port left no container behind. Checked earlier without Docker: the preview server answers 200 and 404, preview.ps1 fails cleanly, and preview.sh removes the container after success and failure against a stub docker command.
Objective: Run the change under review in an isolated, resource-limited container.
Files: preview/Dockerfile, preview/app/*, scripts/preview.ps1, scripts/preview.sh
Prerequisites: T01; Docker Desktop locally or an agreed equivalent
Acceptance: Fixed local route; non-root; CPU, memory and time limits; no secrets or Docker socket; container removed after success and failure.
Verify: .\scripts\preview.ps1
Commit: feat(preview): add isolated disposable preview
T07: Playwright accessibility evidence
Status: Completed
Verification notes: url-policy.test.ts (2 tests) and accessibility.spec.ts (6 tests, real headless Chromium) pass; lint, typecheck and build pass. The e2e run starts the preview server directly, because the container could not run (T06). Findings come from axe-core WCAG A/AA rules, plus an ARIA snapshot.
Objective: Capture ARIA and accessibility findings from the preview.
Files: src/evidence/accessibility.ts, src/evidence/url-policy.ts, playwright.config.ts, tests/e2e/accessibility.spec.ts, tests/url-policy.test.ts
Prerequisites: T02, T06
Acceptance: Real headless run; only the fixed origin is reachable; off-origin redirects and requests are blocked; a seeded defect is detected; output is bounded and redacted.
Verify: npm test; npm run test:e2e
Commit: feat(evidence): capture accessibility findings
T08: Chrome performance traces
Status: Completed
Verification notes: performance.test.ts (3 tests) and performance.spec.ts (3 tests, real CDP traces) pass; the 9 browser tests, lint, typecheck and build pass. A local collect run on the preview page wrote LCP 44.7 ms and interaction 9 ms. Values change between runs and machines.
Objective: Measure LCP and interaction latency with a real CDP trace.
Files: src/evidence/performance.ts, src/evidence/collect.ts, tests/e2e/performance.spec.ts, tests/performance.test.ts
Prerequisites: T07
Acceptance: A real trace and representative interaction produce numbers; results are labelled synthetic lab data, not p75 INP; missing metrics are reported as unavailable.
Verify: npm test; npm run test:e2e
Commit: feat(evidence): record lab performance traces
T09: Read-only MCP review tools
Status: Completed
Verification notes: mcp-tools.test.ts passes (22 tests) through the real HTTP endpoint with a fake GitHub; the full suite (86 tests), typecheck, lint and build pass. The GitHub client also read the metadata of one public run and pull request from the real API. Reading a real evidence artifact waits for the first workflow run (T11).
Objective: Expose diff metadata, accessibility findings and performance summaries.
Files: src/github/read-client.ts, src/mcp/tools/*.ts, src/mcp/server.ts, tests/mcp-tools.test.ts
Prerequisites: T03, T08
Acceptance: Structured bounded output; fixed repository and GitHub host; no caller-supplied URL or path; SHA mismatch and bad artifacts are rejected; no write method exists.
Verify: npm test -- tests/mcp-tools.test.ts
Commit: feat(mcp): expose read-only review evidence tools
T10: Gemini synthesis and Markdown report
Status: Blocked (live check)
Verification notes: Mocked part done: synthesize.test.ts and markdown.test.ts pass (25 tests); the full suite (111 tests), typecheck, lint and build pass. The installed @google/genai also sent the expected request to a local stand-in server. Blocked: npm run smoke:gemini needs the API key and tunnel from T05, so no real model answer was checked.
Objective: Turn evidence into validated findings and a review table.
Files: src/review/synthesize.ts, src/review/validate.ts, src/review/markdown.ts, scripts/review.ts, tests/synthesize.test.ts, tests/markdown.test.ts
Prerequisites: T05, T09
Acceptance: Finite steps and timeout; only allowed tools; unsupported claims and invented numbers are rejected; prompt-injection fixtures stay inert; Markdown is escaped and size-limited.
Verify: npm test (mocked); npm run smoke:gemini (real)
Commit: feat(review): synthesize validated PR findings
T11: Untrusted evidence workflow
Status: Completed
Verification notes: workflow-policy.test.ts (5 tests) and actionlint pass. 2026-12-24: both jobs passed on draft pull request #1 (https://github.com/24521912-source/24521912_NguyenThiCamTu_Lab-/actions/runs/51623222576) and uploaded one evidence.json with the correct head SHA.
Objective: Run checks and collect evidence on pull_request without privileges.
Files: .github/workflows/pr-evidence.yml, tests/workflow-policy.test.ts
Prerequisites: T06, T08
Acceptance: contents: read only; no secrets; exact head SHA; pinned actions; persist-credentials: false; job timeout; one sanitized artifact; cleanup always runs.
Verify: npm test -- tests/workflow-policy.test.ts, then a run on a test PR
Commit: ci(review): collect evidence in unprivileged job
T12: Trusted synthesis and publisher workflow
Status: Blocked (sandbox run)
Verification notes: publisher.test.ts (7 tests) and workflow-policy.test.ts (10 tests) pass against a fake GitHub; the full suite (128 tests), typecheck, lint, build and actionlint pass. Blocked: workflow_run starts only from the default branch on GitHub (R4), so the first real run needs a push plus the MCP and Gemini settings.
Objective: Verify provenance, synthesize, and create or update one bot comment.
Files: .github/workflows/pr-review.yml, src/publish/verify-source.ts, src/publish/comment.ts, tests/publisher.test.ts
Prerequisites: T10, T11; workflow on the sandbox default branch
Acceptance: workflow_run never checks out PR code; repository, workflow, PR, head SHA and artifact format are verified from GitHub data; stale runs are skipped; only the publisher can write comments; no merge, approve or content-write call.
Verify: npm test -- tests/publisher.test.ts; npm test -- tests/workflow-policy.test.ts
Commit: ci(review): publish verified review comment
T13: Deployment, end-to-end proof and documentation
Status: Blocked (deployment and live proof)
Verification notes: Local part done after a clean npm ci: lint, typecheck, npm test (128), npm run test:e2e (9) and build pass. The compiled server with production dependencies answered 403, 401 and 200 as expected. Blocked: deployment, the sandbox PR, the fork PR, the real Gemini run and the container build have not run. Branch protection on main is not enabled. See docs/verification.md.
Objective: Deploy over TLS and prove the pipeline on an authorized PR.
Files: Dockerfile, .dockerignore, README.md, docs/security.md, docs/verification.md
Prerequisites: T12, an authorized hosting account and sandbox repository
Acceptance: All checks pass; remote MCP and Gemini verified; fork PR exposes no secrets; comment updates idempotently; branch protection state reported truthfully; limitations listed.
Verify: npm run lint; npm run typecheck; npm test; npm run test:e2e; npm run build, plus sandbox PR evidence
Commit: docs(reviewer): record deployment and verification evidence