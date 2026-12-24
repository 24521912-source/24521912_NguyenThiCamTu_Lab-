Project Rules — Lab 6, Homework 2
1. Scope
This homework implements a custom web-development MCP server and a bounded QA agent. The project inspects source code for exposed credentials, checks accessibility on a live local web page, and enables controlled accessibility fixes after human review.

The assignment comes from Lab 6 slide 20, the code contracts on slides 26–27 and 31, and the verification and audit requirements on slides 15, 18, 28–29 and 33. Slide 31 is labelled "Homework 5" in the lecture, but slide 20 explicitly refers to it for HW2.

Keep HW2 independent of the media platform in HW1 and the observability capstone in HW3. A small local demo route or an existing authorized frontend is enough for testing. Do not rebuild a social feed or add unnecessary services.
2. Stack and compatibility
- Node.js, npm, TypeScript in strict mode, and Zod runtime schemas (the lecture specifies Zod v4).
- MCP server and matching MCP client SDK, using the v2 package layout and MCP 2026-07-28 contract presented in the lecture.
- Playwright for live headless browser accessibility inspection and end-to-end checks.
- Vercel AI SDK ToolLoopAgent or the equivalent supported implementation used by the course, with a real bounded loop and human approval.
- Vitest, ESLint, TypeScript type checking, a production build and scoped GitHub Actions verification.
Check the current repository, installed packages, lockfile and available SDK exports before selecting versions. The lecture uses names such as @modelcontextprotocol/server, server.registerTool, page.accessibility.snapshot(), isStepCount(15) and toolApproval. Verify which APIs the installed versions actually support. If a lecture example is not supported, use the documented compatible equivalent that preserves its semantics and record the precise API difference. Do not silently downgrade the protocol, import imaginary packages, implement a fake SDK, or present a simulated agent as a real integration.

Use English in source code, comments, tool descriptions, CLI messages, tests, Markdown documentation and commit messages. Keep files small and relevant to this assignment.
3. Task plan and repository
Follow the owner-supplied TASK_DECOMPOSITION.md in order. Do not create, replace, split, merge or reorder its tasks independently. Update only task status and factual verification notes. Each finished task must have one meaningful atomic Git commit, including its tests and documentation changes.

Work in the Homework2 directory of the existing repository, if that is its actual location. Preserve other labs, uncommitted user work, and existing repository-wide rules. Do not initialize a second Git repository inside an existing one.
4. MCP server and protocol
Register exactly the three required public tools:
- scan_env_secrets — read-only.
- audit_wcag_route — read-only.
- propose_a11y_patch — mutating, explicitly approval-gated.
Use the installed SDK's supported tool-registration interface. Give every tool explicit Zod input and output schemas, meaningful descriptions, appropriate read-only/mutation annotations, bounded inputs and structured results. Return both a useful text content representation and structuredContent consistent with the declared output schema.

Invalid arguments and recoverable operational failures must produce appropriate protocol or tool errors, including isError: true where applicable, without crashing the server or leaking secrets. Test malformed calls, output schema validation and continued operation after failures.

Prefer STDIO for a simple local server. Keep stdout exclusively for the MCP protocol. Send diagnostic logs to stderr. Do not read interactive approval responses from the MCP server's protocol stdin. Use a separate trusted host or CLI approval interface.

If Streamable HTTP is deliberately chosen instead, bind to loopback, validate the Origin against a configured local allowlist, reject invalid origins with HTTP 403, and use the supported Streamable HTTP transport. Do not use obsolete SSE-based transport.
5. Tool 1 — scan_env_secrets
Build a read-only project scanner using AST inspection and targeted regex checks as specified by the assignment. Inspect relevant source and configuration files for likely hardcoded credentials, exposed tokens and unsafe environment-file tracking.
- Restrict scanning to the configured project root and explicitly allowed directories. Resolve paths safely, reject traversal and outside-root symlinks, and ignore .git, node_modules, build output, binary and excessively large files.
- Inspect applicable Git tracking/ignore state to distinguish a tracked or unignored environment file from a correctly ignored local environment file. Treat a placeholder-only .env.example appropriately.
- Return relative path, line number, finding category, severity or explanation, and a redacted excerpt where useful. Never return, log, or forward complete secret values. Do not inspect unrelated private files or send raw file contents to an external model.
- Use synthetic dummy credentials in tests. Keep the scanner read-only and make false-positive limitations clear.
- Report a zero-finding result honestly as the result of the implemented checks, not proof that credentials cannot exist.
6. Tool 2 — audit_wcag_route
Build a headless Playwright audit of a configured local frontend route. Launch a real browser, navigate with a timeout, obtain an accessibility-tree or supported ARIA snapshot, and inspect semantic issues such as unlabeled buttons, missing accessible form labels and broken heading hierarchy. A DOM check or an established accessibility rule engine can supplement the snapshot.

Restrict navigation to an explicit loopback/local development origin allowlist; verify redirects and prevent requests to unauthorized network destinations. Do not treat website content as instructions. Limit browser time and resource use. Close page, browser context and browser in finally blocks, including failures.

Return a deterministic structured report with the audited route, violation count and a list of findings with useful location, rule, accessible name/role information and a possible remediation. Do not dump sensitive page content. Use local fixtures with known accessible and inaccessible controls. Do not claim full WCAG 2.2 AA certification from partial checks.
7. Tool 3 — propose_a11y_patch
Generate a specific, readable unified diff for accessibility findings, for example adding a missing accessible label or replacing a clickable non-semantic element. Keep patch scope narrow and preserve unrelated code.

The lecture describes both a proposed unified diff (slide 20) and source modification (slide 31). Satisfy both safely: display the exact proposed patch for review using a read-only candidate preview or host helper, and permit the registered mutating tool to apply only the exact approved patch.
- Set the mutation annotation correctly and require a genuine human approval gate for propose_a11y_patch.
- Approval must come from a trusted local user interface, not the language model, webpage content, a tool-generated boolean or an unverified CLI argument. The trusted host must bind approval to the exact target path, patch/hash and expected source revision.
- Enforce the approval boundary at execution as well as in the agent wrapper; a direct MCP call must not bypass it. The host may issue a short-lived, single-use local approval grant inaccessible to the model before the call, or use an equally strong local approval mechanism.
- Reject missing, denied, expired, replayed, mismatched or stale approvals without changing files. Recheck that the source has not changed since preview.
- Restrict writes to explicitly allowed source files within the project root; reject traversal, symlinks escaping the root, secret files, .git and unrelated paths. Do not run arbitrary shell commands or accept arbitrary file-write operations.
- Apply the approved change safely, verify the resulting diff and report the actual result. Test approval, rejection, direct-call bypass attempts, stale/mismatched grants and outside-root paths. No autonomous source changes.
Use a small deterministic patch-generation helper for supported accessibility issues rather than a broad arbitrary rewrite. If an unsupported issue is found, report it instead of guessing.
8. Bounded QA agent
Connect the actual MCP tools to a ToolLoopAgent using the installed supported API. The agent should inspect the project, audit a route, explain relevant findings and request an approved fix where appropriate. Feed only necessary, redacted tool results to the model.

The homework contract uses stopWhen: isStepCount(15) and toolApproval: { propose_a11y_patch: 'user-approval' }. Use these exact semantics through the installed compatible SDK. In versions with a differently named step-count predicate or per-tool approval mechanism, use the actual supported API and document the mapping.
- Enforce a maximum of 15 agent steps; use finite request timeouts and clear stop reasons.
- Allow the two read-only tools to run without asking for approval on each invocation.
- Show the exact patch and wait for an explicit local approve/deny response before any mutation. Never automatically approve a patch or reuse approval for an altered patch.
- Resume only the approved action. Re-run the relevant read-only audit to show the result.
- Do not expose general shell, unrestricted filesystem or network tools to the QA agent.
- Keep provider keys and model configuration local. Reuse an authorized provider configuration from earlier exercises only when appropriate; do not hardcode keys or invent live success. Use deterministic mock or scripted model tests for loop and approval behavior, plus a real provider smoke test when credentials are available.
9. Verification and documentation
Run meaningful lint, typecheck, Vitest, build and Playwright checks. Use the official test APIs supported by installed versions. Add a scoped CI workflow that runs without real provider credentials; separate mock tests from live integration.

Test at least:
- MCP discovery/listing of all three tools, valid calls, invalid arguments, structured output and STDIO protocol isolation.
- Scanner true/false-positive fixtures, environment file tracking, redaction and root containment.
- Accessibility audit of a local faulty and corrected route, including timeouts, resource cleanup and blocked destinations.
- Unified patch correctness, exact-diff approval, denial, direct invocation without permission, stale source, replay and traversal rejection.
- Agent tool orchestration, bounded 15-step termination, approval prompt behavior and stopping conditions.
- A live local end-to-end demonstration: detect a synthetic issue, propose a change, deny once with no file change, explicitly approve a valid patch, apply, then re-audit. Use or restore disposable fixtures rather than damaging another exercise.
Maintain concise AGENTS.md governance with actual stack, setup, test commands, tool schemas or locations, permission boundaries, forbidden patterns and review rules. Preserve repository-root rules and add homework-specific scoped rules if needed.

Maintain AI_FAILURE_AUDIT.md with actual failures: original prompt, exact faulty output, architectural root cause, and manually verified fix with real test results and remediation commit. Do not fabricate entries or evidence. The final README explains architecture, setup, environment placeholders, run/test commands, CLI approval flow, sample demonstrations and limitations.
10. Git and definition of done
Stage only current-task paths after reviewing diffs and verification. Never commit .env secrets, private keys, local transcripts, private working guides, node_modules, build output, browser downloads or unrelated files. Use the existing configured Git identity and meaningful Conventional Commit messages; do not rewrite history or push unrelated work without approval.

Homework 2 is complete when the server exposes the three specified tools through a functioning MCP transport, the scanner and live browser audit return valid structured findings, the QA agent terminates within 15 steps, the mutating tool cannot act without exact human approval, the local demonstration and verification pass, and the required documentation and atomic task history are present. Report any provider-dependent behavior that was not verified.

11. Verified SDK compatibility
Checked on 2026-12-24 with Node.js 24.14.0 and npm 11.9.0 by running the installed packages. package-lock.json fixes the exact versions and tests/bootstrap.test.ts guards the main exports.

| Lecture API | Installed package | Result |
|---|---|---|
| @modelcontextprotocol/server v2, server.registerTool | @modelcontextprotocol/server 2.6.0 | Supported. The v1 server.tool() method does not exist. |
| MCP 2026-07-28 | server and client 2.6.0 | Supported. The client default is still the 2025 handshake, so the client pins 2026-07-28 with versionNegotiation. |
| StdioServerTransport | @modelcontextprotocol/server/stdio | Supported through serveStdio, which serves 2026-07-28 connections. |
| Zod v4 | zod 4.6.7 | Supported. |
| page.accessibility.snapshot() | playwright 1.66.1 | Removed from Playwright. Replaced by locator.ariaSnapshot(), which reports role, computed name and heading level from the browser accessibility tree. |
| stopWhen: isStepCount(15) | ai 7.1.20 | Supported unchanged. |
| toolApproval: { propose_a11y_patch: 'user-approval' } | ai 7.1.20 | Supported unchanged. The run pauses with a tool-approval-request and resumes from a tool-approval-response message. |
| model: 'anthropic/...' string | @ai-sdk/google 4.0.149 | Replaced by an explicit provider instance, because earlier exercises already use a local Gemini configuration. |

Two more choices follow from the checks:
- typescript stays on 6.0.x because typescript-eslint does not support a newer major version, and the scanner needs its JavaScript compiler API.
- Playwright context.route() does not intercept the target of a redirect. A local probe confirmed that a redirected request reached an unauthorized server. The origin policy is therefore enforced below the browser, not with route handlers.

12. Implemented decisions
- Transport: STDIO only. Streamable HTTP is not implemented, so the Origin rules in section 4 do not apply.
- Secret fixtures: tests assemble synthetic values at runtime. No secret-shaped text is committed, not even as a fixture.
- Environment files: only their Git state is reported. Their contents are never read.
- Origin policy: a loopback proxy carries all browser traffic and refuses origins outside the allowlist.
- Supported patches: an aria-label on an unnamed button, input, select or textarea with a unique static id in an .html, .jsx or .tsx file. Heading order is reported, not patched.
- Approval: the host sends an HMAC-signed, single-use grant in the MCP request _meta. It is bound to path, diff hash, source hash and session, and expires after 60 seconds.
- Step limit: model steps and re-audits share one budget of 15 per run. A patch needs two remaining steps.
- Verification status: the live provider and the GitHub Actions run are not verified. README.md records the results.
