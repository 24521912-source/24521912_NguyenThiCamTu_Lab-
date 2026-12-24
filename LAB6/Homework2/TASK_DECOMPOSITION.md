Task Decomposition — Lab 6 Homework 2
Custom Web-Dev MCP Server & QA Agent
1. Goal and scope
Build a local, secure web-development QA system that exposes three real MCP tools and integrates them with a bounded, human-approved ToolLoopAgent workflow:
- scan_env_secrets: read-only credential and environment-configuration scanning.
- audit_wcag_route: read-only accessibility inspection of authorized local routes.
- propose_a11y_patch: restricted source mutation using an exact, explicitly approved unified diff.
This is HW2 only. Do not implement HW1 media functionality or HW3 observability functionality.

Target workspace: the existing repository's LAB6/Homework2/ directory (expected location; confirm in T01). All paths below are relative to Homework2 except paths explicitly marked repository-root-relative.

Planning baseline: repository-check output and installed SDK versions have not yet been provided. This is the proposed initial plan, not a claim about current files or successful tests. T01 confirms the baseline and makes any necessary path or prerequisite corrections with the user's agreement. Do not recreate existing valid files or overwrite unrelated changes.

Status legend: Pending | In Progress | Blocked | Done. All tasks start as Pending. A task is Done only after its checks pass, the task status is updated, and its scoped commit is created.
2. Target architecture
Human operator -> Trusted local CLI / approval host
                     |
                     v
              ToolLoopAgent (maximum 15 steps)
                     |
                     v
                Real MCP client
                     | STDIO
                     v
                Real MCP server
                     |
        +------------+---------------+
        |            |               |
     Secret scan   Route audit     Approved patch apply
     (read-only)   (read-only)     (mutating, guarded)
        |            |               |
     Local files   Local browser   Authorized source root
The trusted host previews a deterministic patch, displays the exact diff, obtains explicit human approval, and provides a one-use trusted authorization to the mutation execution layer. No model-supplied approval boolean is accepted. The server never reads human prompts from protocol stdin. An independent direct MCP call cannot authorize a write.
3. Task overview
ID	Task	Prerequisites	Status	Proposed commit
T01	Verify workspace, bootstrap TypeScript and project rules	None	Done	chore(hw2): initialize strict TypeScript project and planning docs
T02	Establish MCP STDIO transport, schemas and tool infrastructure	T01	Done	feat(hw2): establish typed MCP server and client infrastructure
T03	Implement read-only credential and env scanning	T02	Done	feat(hw2): add scoped and redacted secret scanning tool
T04	Implement real local Playwright accessibility auditing	T02	Done	feat(hw2): add local route accessibility audit tool
T05	Generate narrow accessibility patch previews	T04	Done	feat(hw2): generate deterministic accessibility patch previews
T06	Enforce exact human-approved patch mutation	T05	Done	feat(hw2): enforce one-time authorization for patch application
T07	Verify complete MCP protocol and tool integration	T03, T04, T06	Done	test(hw2): verify MCP tool discovery and secure protocol responses
T08	Connect tools to the agent and trusted approval host	T07	Done	feat(hw2): connect MCP tools to the trusted agent approval host
T09	Enforce the 15-step agent limit and post-patch re-audit	T08	Done	feat(hw2): enforce bounded agent execution and re-audit
T10	Complete security regression and Playwright E2E verification	T09	Done	test(hw2): add end-to-end and security regression coverage
T11	Add scoped GitHub Actions verification	T10	Done	ci(hw2): add scoped quality and browser verification workflow
T12	Finalize documentation and perform final acceptance	T11	Done	docs(hw2): finalize QA agent documentation and acceptance checklist
4. Detailed tasks
T01 — Verify workspace, bootstrap TypeScript and project rules
Status: Done
Prerequisites: None

Objective: Establish a verified, reproducible npm project without disturbing the shared repository or other exercises.

Affected paths (create or update only as necessary):
- package.json, package-lock.json, tsconfig.json, eslint.config.mjs, vitest.config.ts
- .gitignore, src/index.ts, tests/bootstrap.test.ts
- Project_rules.md, TASK_DECOMPOSITION.md, AGENTS.md, AI_FAILURE_AUDIT.md
Work and acceptance criteria:
- [x] Confirm current directory, repository root, branch, existing changes and local Node/npm versions; honor existing repository-root AGENTS.md.
- [x] Do not initialize a nested Git repository or modify other exercises.
- [x] If the project is empty, bootstrap a minimal strict TypeScript npm project; otherwise preserve and adapt the existing valid setup.
- [x] Check official documentation, package availability, installed versions and relevant exports for MCP, Zod v4, Playwright and the agent SDK before relying on lecture APIs.
- [x] Record exact compatibility choices in project documentation: lecture @modelcontextprotocol/server v2, MCP 2026-07-28, server.registerTool, page.accessibility.snapshot(), isStepCount(15), and toolApproval versus supported equivalents.
- [x] Configure npm scripts for typecheck, lint, test and build; create a small working bootstrap test.
- [x] Ignore real local env files, dependencies, generated build/test output and private notes; retain safe placeholder-only examples if needed.
- [x] Initial English project rules and AGENTS.md describe real stack, scope, approval boundaries and checks; the failure audit has headings/blank template only.
Verification (PowerShell):
Get-Location
Get-ChildItem -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
npm run typecheck
npm run lint
npm test
npm run build
Expected: Correct workspace and clean scoped verification; no unresolved compatibility assumptions are treated as implemented features.

Commit: chore(hw2): initialize strict TypeScript project and planning docs

Verification notes: Checked on 2026-12-24 with Node 24.14.0 and npm 11.9.0 on branch main. typecheck, lint, test (3 passed) and build succeeded. SDK findings are in Project_rules.md section 11. AGENTS.md exists locally and is not committed, by the owner's decision.
T02 — Establish MCP STDIO transport, schemas and tool infrastructure
Status: Done
Prerequisites: T01

Objective: Provide real MCP SDK infrastructure and reusable runtime validation before implementing the three tools.

Affected paths: package.json, package-lock.json, src/mcp/server.ts, src/mcp/client.ts, src/mcp/contracts.ts, src/mcp/results.ts, src/security/projectRoot.ts, src/index.ts, tests/mcp/transport.test.ts, tests/security/projectRoot.test.ts

Work and acceptance criteria:
- [x] Pin the documented compatible MCP SDK and Zod v4 dependencies; use the actual supported registerTool API, not a fake protocol.
- [x] Connect a real local client and server through STDIO; startup and diagnostic logs go to stderr, never protocol stdout.
- [x] Establish typed Zod input/output contracts, validated structuredContent, matching text content and recoverable isError responses.
- [x] Define canonical authorized root and shared path checks; reject traversal, unauthorized absolute paths, escapes via symlinks/junctions and invalid filesystem targets.
- [x] Establish read-only versus mutating tool annotation conventions; verify exact lecture-required permission annotation before registering the mutating tool.
- [x] Test client/server initialization, listing, clean shutdown and errors; do not advertise unfinished tool implementations as working.
Verification:
npm run typecheck
npm run lint
npm test -- tests/mcp/transport.test.ts tests/security/projectRoot.test.ts
npm run build
Expected: Actual client/server handshake succeeds; scope escapes are rejected; stdout contains only MCP protocol traffic.

Commit: feat(hw2): establish typed MCP server and client infrastructure

Verification notes: typecheck, lint, test (20 passed) and build succeeded. The transport tests start the real server process and negotiate 2026-07-28. No tool is registered yet.
T03 — Implement read-only credential and env scanning
Status: Done
Prerequisites: T02

Objective: Register and implement scan_env_secrets with AST/regex scanning, Git awareness, scope restrictions and redacted output.

Affected paths: src/tools/scanEnvSecrets.ts, src/scanner/astScan.ts, src/scanner/patterns.ts, src/scanner/gitEnvStatus.ts, src/scanner/redaction.ts, src/security/projectRoot.ts, src/mcp/contracts.ts, src/mcp/server.ts, tests/scanner/scanEnvSecrets.test.ts, tests/fixtures/secrets/

Work and acceptance criteria:
- [x] Use AST inspection for supported JS/TS sources and bounded regex matching for relevant text/config files.
- [x] Detect likely hardcoded credentials, unmasked tokens and tracked/unignored sensitive env configurations.
- [x] Use read-only Git operations with restricted arguments and no shell interpolation; handle placeholder-only env examples without false exposure claims.
- [x] Skip dependency, build, binary and oversized files; follow canonical-root restrictions and reject escaping symlinks.
- [x] Return validated findings with project-relative path, line, category, severity and redacted evidence.
- [x] Never include full secrets, raw private source or sensitive values in responses/logs or model context.
- [x] Use synthetic dummy fixtures and temporary Git repositories; test expected positives, benign placeholders, redaction, skip rules and no writes.
- [x] Register the tool with its read-only annotation and schema-valid success/error responses.
Verification:
npm test -- tests/scanner/scanEnvSecrets.test.ts
npm run typecheck
npm run lint
Expected: Synthetic defects are detected; full dummy secret values do not appear in returned findings; excluded files and outside-root targets are not scanned.

Commit: feat(hw2): add scoped and redacted secret scanning tool

Verification notes: typecheck, lint and test (25 passed) succeeded. The scanner tests build synthetic values and Git repositories at runtime in temporary folders, so tests/fixtures/secrets/ was not needed and no secret-shaped text is committed.
T04 — Implement real local Playwright accessibility auditing
Status: Done
Prerequisites: T02

Objective: Register audit_wcag_route and inspect a real authorized local web page through Playwright.

Affected paths: package.json, package-lock.json, src/tools/auditWcagRoute.ts, src/a11y/browserAudit.ts, src/security/allowedOrigins.ts, src/mcp/contracts.ts, src/mcp/server.ts, tests/a11y/auditWcagRoute.test.ts, tests/fixtures/web/

Work and acceptance criteria:
- [x] Install the verified Playwright package and Chromium; create local faulty and corrected fixtures.
- [x] Use an actual accessibility tree/ARIA snapshot through the installed supported API plus necessary DOM checks.
- [x] Detect known unnamed buttons, missing accessible labels for controls and broken heading hierarchy; return rule IDs, severity, safe selectors/evidence and useful recommendations.
- [x] Enforce explicit local development origin allowlist on initial navigation, redirects and browser requests; reject unapproved hosts/schemes, including external resource requests.
- [x] Use finite navigation/action timeouts and always close page/context/browser resources in failure paths.
- [x] Register the tool as read-only; validate structured results and recoverable errors.
- [x] Confirm faulty versus corrected fixtures produce the expected difference; do not describe the bounded check as complete WCAG certification.
Verification:
npx playwright install chromium
npm test -- tests/a11y/auditWcagRoute.test.ts
npm run typecheck
npm run lint
Expected: Real browser tests detect the intended defects, corrected fixtures pass those checks, and unauthorized redirects/requests are blocked.

Commit: feat(hw2): add local route accessibility audit tool

Verification notes: typecheck, lint and test (32 passed) succeeded with real headless Chromium. Redirect, subresource, fetch and WebSocket requests to an unlisted origin reached that server 0 times. Browser processes exit slowly on the development machine (4 to 30 seconds), so an audit returns after at most 1 second of shutdown and Playwright finishes closing the browser in the background.
T05 — Generate narrow accessibility patch previews
Status: Done
Prerequisites: T04

Objective: Generate an exact, reviewable unified diff for supported accessibility defects without editing source.

Affected paths: src/a11y/patchPreview.ts, src/a11y/patchPolicy.ts, src/a11y/patchTypes.ts, src/security/projectRoot.ts, tests/a11y/patchPreview.test.ts, tests/fixtures/patches/

Work and acceptance criteria:
- [x] Implement a deterministic read-only preview helper callable by the trusted host.
- [x] Support a small explicit set of accessibility fixes where source location and intended accessible name are unambiguous.
- [x] Produce the exact unified diff, normalized target path, expected source-content hash, diff hash and candidate identifier.
- [x] Refuse unsupported, ambiguous or unsafe edits instead of guessing or writing arbitrary model-generated patches.
- [x] Reject secret files, traversal, outside-root symlinks, unsupported file types and unrelated modifications.
- [x] Verify that preview generation does not alter the source and identical inputs yield identical candidate data.
- [x] Keep the candidate helper read-only; no patch application occurs in T05.
Verification:
npm test -- tests/a11y/patchPreview.test.ts
npm run typecheck
npm run lint
Expected: A narrow valid diff is generated for supported fixtures; unsupported targets are refused; source bytes are unchanged.

Commit: feat(hw2): generate deterministic accessibility patch previews

Verification notes: typecheck, lint and test (48 passed) succeeded. Git applies every generated diff to exactly the expected bytes. Supported fixes: aria-label on an unnamed button, input, select or textarea that has a unique static id, in .html, .jsx and .tsx files. Heading order is reported but not patched.
T06 — Enforce exact human-approved patch mutation
Status: Done
Prerequisites: T05

Objective: Register propose_a11y_patch and ensure its execution layer writes only a previously reviewed and explicitly authorized candidate.

Affected paths: src/tools/proposeA11yPatch.ts, src/a11y/applyPatch.ts, src/security/approvalGrant.ts, src/security/grantStore.ts, src/security/projectRoot.ts, src/mcp/contracts.ts, src/mcp/server.ts, tests/security/patchApproval.test.ts

Work and acceptance criteria:
- [x] Register the exact tool name propose_a11y_patch with the lecture-required mutation/approval annotation and appropriate actual SDK annotations (not read-only).
- [x] Implement a trusted local authorization mechanism: host-only authenticated one-use grant, bound to canonical path, exact diff hash, expected source hash, session and expiry.
- [x] Ensure the grant cannot be minted through the model or a public MCP tool; keep signing material/private approval channel out of model-visible inputs and results.
- [x] Validate authorization inside the server mutation execution layer as well as at the trusted host boundary. A model-supplied boolean, direct call without a grant, or fabricated token must fail.
- [x] Revalidate path, policy, diff and source revision immediately before writing; use serialized per-target operations and safe write handling to reduce races.
- [x] Consume authorization once, reject replay, expiry, denial, mismatch and stale source; do not write on any failed validation.
- [x] Apply only the exact approved supported diff; no unrestricted shell, generic write tool or unrelated edit.
- [x] Test authorization using deterministic test-issued grants only, never a production auto-approval path.
Verification:
npm test -- tests/security/patchApproval.test.ts
npm run typecheck
npm run lint
Expected: Approved exact patch changes only the intended source; unauthorized, denied, stale and replayed requests leave source bytes unchanged.

Commit: feat(hw2): enforce one-time authorization for patch application

Verification notes: typecheck, lint and tests/security (30 passed) succeeded. A grant is an HMAC-signed, single-use token bound to path, diff hash, source hash, session and a 60 second expiry. It travels in the MCP request _meta, outside the tool input schema. Without a key from the approval host, the server refuses every patch.
T07 — Verify complete MCP protocol and tool integration
Status: Done
Prerequisites: T03, T04, T06

Objective: Prove the three required implementations work as real tools over MCP rather than only direct function calls.

Affected paths: src/mcp/server.ts, src/mcp/client.ts, src/mcp/contracts.ts, src/mcp/results.ts, tests/mcp/tools.integration.test.ts, tests/mcp/transport.test.ts

Work and acceptance criteria:
- [x] Launch the actual server from the real MCP client and discover all three exact tool names.
- [x] Verify input and output schema contracts, read-only/mutation annotations, content and structuredContent through the protocol.
- [x] Invoke scanning and browser auditing on synthetic fixtures and check schema-consistent findings.
- [x] Verify malformed inputs and recoverable runtime errors use supported MCP error semantics; recoverable tool failures carry isError: true.
- [x] Verify a direct protocol call to the mutating tool without authorization cannot modify a fixture; verify the trusted one-use authorized path and replay rejection.
- [x] Verify protocol stdout isolation, graceful termination and resource cleanup.
Verification:
npm test -- tests/mcp
npm run typecheck
npm run lint
npm run build
Expected: All three registered tools are discoverable and callable through a real STDIO connection; errors cannot be mistaken for success.

Commit: test(hw2): verify MCP tool discovery and secure protocol responses

Verification notes: typecheck, lint, build and tests/mcp (10 passed) succeeded against the real server process. Invalid input, runtime failures and unapproved patch calls all return isError: true and the server keeps serving.
T08 — Connect tools to the agent and trusted approval host
Status: Done
Prerequisites: T07

Objective: Connect the supported ToolLoopAgent API to discovered MCP tools and provide real local terminal approval.

Affected paths: package.json, package-lock.json, src/agent/createAgent.ts, src/agent/mcpTools.ts, src/agent/provider.ts, src/host/approvalHost.ts, src/host/cli.ts, src/security/approvalGrant.ts, src/index.ts, .env.example, tests/agent/approvalHost.test.ts, tests/agent/mcpTools.test.ts

Work and acceptance criteria:
- [x] Use the actual installed agent SDK and supported model provider API; map lecture toolApproval semantics to a documented equivalent where necessary.
- [x] Read provider config from local environment only; use verified model IDs/configuration and safe placeholder-only examples, never real keys in Git.
- [x] Connect real MCP tool discovery and calls to the agent; expose read-only tools independently of the mutation approval workflow.
- [x] Display the exact target, unified diff and expected revision to the human in the trusted local CLI.
- [x] Require an explicit affirmative action; denial, blank input, EOF or noninteractive runs must fail closed.
- [x] Inject a host-issued authorization into the protected execution path only after approval; never let the model approve itself or see the authorization secret.
- [x] Keep human input on the host terminal, separate from the MCP child process protocol stdin.
- [x] Use deterministic mock-model and injectable test approval inputs in tests; no real provider key is needed for automated checks.
Verification:
npm test -- tests/agent/approvalHost.test.ts tests/agent/mcpTools.test.ts
npm run typecheck
npm run lint
Expected: Read-only calls require no approval; mutation waits for real explicit approval; denial and absent human approval never issue a valid grant.

Commit: feat(hw2): connect MCP tools to the trusted agent approval host

Verification notes: typecheck, lint and tests/agent (17 passed) succeeded with a deterministic mock model and the real MCP server. The terminal prompt is in src/host/terminalPrompt.ts. The CLI entry point src/host/cli.ts follows in T09 with the run loop it starts. No provider key is configured on this machine, so no live model was called.
T09 — Enforce the 15-step agent limit and post-patch re-audit
Status: Done
Prerequisites: T08

Objective: Implement bounded agent orchestration, follow-up accessibility verification and distinct outcome reporting.

Affected paths: src/agent/createAgent.ts, src/agent/runAgent.ts, src/agent/stepBudget.ts, src/host/cli.ts, package.json, tests/agent/stepBudget.test.ts, tests/agent/agentWorkflow.test.ts

Work and acceptance criteria:
- [x] Configure the actual supported equivalent of stopWhen: isStepCount(15); enforce a hard maximum of 15 agent steps for the complete run, including resumed execution.
- [x] Do not reset the budget after approval and do not invent an unsupported SDK stop predicate.
- [x] Reserve sufficient execution capacity to re-audit after a mutation, or refuse the mutation if required verification cannot be completed within the bounded workflow.
- [x] After a successful write, actually re-audit the authorized local route via MCP and report the observed findings; handle source changes that are not yet reflected by the running page.
- [x] Distinguish no change, approval denied, patch applied and verified, remaining defects, verification failure and step-limit termination.
- [x] Test a deterministic model that attempts more than 15 steps and prove no 16th agent step executes; test approval/denial and post-patch re-audit order.
- [x] Add the documented CLI script (npm run agent) and optional real-provider smoke command (npm run smoke:provider) using local authorized config only.
- [x] Record any real-provider smoke verification separately from deterministic mock success; do not claim live provider verification without actual credentials and a successful run.
Verification:
npm test -- tests/agent/stepBudget.test.ts tests/agent/agentWorkflow.test.ts
npm run typecheck
npm run lint
npm run build
Optional, only when verified model configuration is available:
npm run smoke:provider
Expected: A maximum of 15 agent steps; the successful mutation workflow re-audits the real route; mock and live-provider outcomes are not conflated.

Commit: feat(hw2): enforce bounded agent execution and re-audit

Verification notes: typecheck, lint, build and test (102 passed) succeeded with deterministic models. Model steps and re-audits share one budget of 15, and an approval does not reset it. npm run smoke:provider reported SKIPPED because no provider key is configured, so the live provider is not verified.
T10 — Complete security regression and Playwright E2E verification
Status: Done
Prerequisites: T09

Objective: Validate the complete scan/audit/preview/approval/apply/re-audit workflow and its security boundaries.

Affected paths: playwright.config.ts, package.json, package-lock.json, tests/e2e/qaWorkflow.spec.ts, tests/e2e/fixtures/, tests/security/regression.test.ts, relevant existing implementation/tests only for verified defects

Work and acceptance criteria:
- [x] Add an actual Playwright E2E suite with real local fixtures on isolated temporary project copies.
- [x] Demonstrate initial defects, exact preview, mock deterministic agent with test-controlled human decision, authorized apply and final re-audit in the positive workflow.
- [x] Demonstrate denial and direct protocol bypass attempts leave source unchanged.
- [x] Cover scanner redaction, path traversal, symlink/junction escape where supported, scope restrictions, origin/redirect/resource restrictions, stale source, mismatched grants, replay and browser cleanup.
- [x] Test supported failure paths, step-limit termination and protocol stdout isolation.
- [x] Ensure automated tests require neither real provider credentials nor public network access to model services.
- [x] Treat OS capability limitations transparently; do not silently disable meaningful security checks.
Verification:
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
Expected: All quality checks pass, with real browser E2E verification and meaningful assertions for the required security behaviors.

Commit: test(hw2): add end-to-end and security regression coverage

Verification notes: typecheck, lint, build, test (105 passed, 1 skipped) and test:e2e (3 passed) succeeded on Windows 11 with real Chromium and a scripted model. The skipped test needs file symlinks, which Windows allows only with admin rights or Developer Mode; directory junction escapes are tested. Removing five safeguards one at a time made tests fail; the source-revision check needed a stronger test first.
T11 — Add scoped GitHub Actions verification
Status: Done
Prerequisites: T10

Objective: Create a reproducible CI workflow scoped to Homework2 without interfering with other labs.

Affected paths: repository-root-relative .github/workflows/lab6-hw2-ci.yml

Work and acceptance criteria:
- [x] Confirm the actual repository-root-relative Homework2 path before writing workflow filters and working-directory.
- [x] Trigger the workflow for relevant homework and workflow file changes on push/pull request.
- [x] Use compatible Node version, npm ci with committed lockfile, Playwright Chromium installation and a bounded job timeout.
- [x] Run typecheck, lint, Vitest, build and Playwright E2E.
- [x] Configure least necessary workflow permissions; no live provider secrets or external model calls in CI.
- [x] Preserve existing workflows and unrelated exercises; distinguish local checks from an observed remote CI run.
Verification from Homework2:
npm ci
npx playwright install chromium
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
git diff --check
Expected: Local CI-equivalent checks pass and workflow YAML is scoped correctly. Remote GitHub Actions status is verified only after an authorized push and an actual run.

Commit: ci(hw2): add scoped quality and browser verification workflow

Verification notes: The workflow commands were run locally on Windows after npm ci: typecheck, lint, test (105 passed, 1 skipped), build and test:e2e (3 passed) succeeded. Two earlier full test runs had 4 and 3 failures. The recorded error was that the server connection closed during the MCP discovery probe, while other work was running on the machine. The cause was not found; the next 12 full runs passed, and no retry was added. The workflow has not run on GitHub because nothing was pushed.
T12 — Finalize documentation and perform final acceptance
Status: Done
Prerequisites: T11

Objective: Finish the submission-ready project documentation and verify the assignment against the implemented behavior.

Affected paths: README.md, Project_rules.md, AGENTS.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md (user-authored genuine entries only, if any)

Work and acceptance criteria:
- [x] Write English README covering purpose, architecture, requirements, installation, local configuration, tool contracts, usage, CLI approval/denial example, step limit, re-audit, tests and limitations.
- [x] Document actual lecture-to-installed-SDK differences with official references and the exact supported equivalents used.
- [x] Document read-only boundaries, authorization enforcement, redacted scanning, local origin restrictions and limited accessibility coverage.
- [x] Record real verification outcomes; explicitly differentiate automated mock-model testing from optional real-provider smoke testing and remote CI.
- [x] Refresh Project_rules.md and AGENTS.md to reflect implemented behavior rather than proposed features.
- [x] Maintain the genuine AI_FAILURE_AUDIT.md only from actual incidents written by the user; never fabricate incidents, commands, results or commit hashes.
- [x] Confirm final task statuses, clean scoped Git diff, relevant commit history and no real secrets, private notes, dependency directories, build output or obsolete Heroku URLs committed.
- [x] Prepare a short defense checklist for the protocol, schemas, tool permissions, Playwright evidence, exact patch approval, 15-step bound and actual tests.
Verification:
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
git status -sb
git diff --check
git log -12 --oneline
Optional: npm run smoke:provider only with verified authorized local provider configuration.

Expected: The final repository meets the documented HW2 requirements; any unavailable live-provider/remote-CI verification is disclosed rather than recorded as passing.

Commit: docs(hw2): finalize QA agent documentation and acceptance checklist

Verification notes: Final run on 2026-12-24: typecheck, lint, test (105 passed, 1 skipped), build and test:e2e (3 passed) succeeded. The demo was also run in a real pseudo-terminal with one denial and two approvals. Not verified: the live provider (no key configured) and the remote GitHub Actions run (nothing pushed). AGENTS.md stays local by the owner's decision, and AI_FAILURE_AUDIT.md contains only the blank template until the owner adds entries.
5. Execution and commit discipline
- Work through tasks in order, one task per planned commit. Reuse files and code from previous tasks. Any necessary change to task IDs, scope, ordering or commit boundaries requires user agreement.
- Before a task begins, mark it In Progress. On a blocker, keep the same task and diagnose it; do not proceed with broken verification.
- At completion, update both the task overview and detailed status and provide the complete updated TASK_DECOMPOSITION.md.
- The human operator creates files, runs commands, reviews changes and commits locally. Never claim to execute commands on the operator's Windows computer.
- For each task, use this Git sequence from the verified working directory, replacing the placeholders with explicit affected paths and the planned commit message:
git status -sb
git diff --check
git add -- <explicit-task-paths>
git diff --cached --check
git diff --cached
git commit -m "<planned-commit-message>"
git log -1 --oneline
git status -sb
- Include the updated TASK_DECOMPOSITION.md in each task's staged paths. Stage only actual task changes; inspect the staged diff and exclude unrelated files.
- Do not use blind git add ., force-push, reset, amend, empty commits, or automated commits attributed to someone other than the human operator. Do not add AI co-author trailers, contributor attribution, or fabricated authorship metadata; use the user's existing Git author identity and follow any actual course disclosure requirements.
- Commit locally by default. Push only on explicit request, to the verified remote/branch; get confirmation before pushing pre-existing local commits.
- All code, identifiers, comments, UI/CLI strings, project documents and commit messages are in English. Practical guidance to the operator is in Vietnamese.
6. Assignment acceptance matrix
Assignment requirement	Implemented by	Verified by
Strict TypeScript, Zod v4, actual MCP SDK and STDIO	T01–T02	T02, T07, T10–T12
scan_env_secrets, AST/regex, Git env handling, redaction	T03	T03, T07, T10
audit_wcag_route, real Playwright, local origin policy	T04	T04, T07, T10
Unified diff preview and exact authorized mutation	T05–T06	T05–T07, T10
ToolLoopAgent with trusted local human approval	T08	T08–T10
Hard 15-step limit and actual post-patch re-audit	T09	T09–T10
Typecheck, lint, Vitest, build, real Playwright E2E	T01–T10	T10–T12
Scoped GitHub Actions	T11	T11–T12
Project rules, AGENTS, task plan, genuine failure audit, final README	T01, T12	T12
Current next task: none. All tasks are Done.