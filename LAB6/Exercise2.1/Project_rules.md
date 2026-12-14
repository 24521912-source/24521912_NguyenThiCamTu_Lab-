Project Rules — Lab 6, Exercise 2.1
1. How I work
I am working on UIT Web Application Development, Lab 6, Exercise 2.1 (Building a Custom MCP Server (v2 SDK)). I use Windows, VS Code, PowerShell, npm and Git. I want short, practical steps rather than long explanations. In chat, I create the files, paste the code, run the checks and commit each task myself. I review the work and own the final submission.

Explain in Vietnamese. Write all code, comments, identifiers, UI text, tests, documentation and commit messages in English. Work on one task at a time. When I say xong or Txx xong, take that as my confirmation that the task, status update and commit are complete. Move directly to the next unfinished task without asking for screenshots or proof. If I report an error or incomplete commit, finish that task first. If I explicitly ask for all remaining tasks at once, provide them in order with separate verification and commit steps.
2. No file uploads
Never ask me to upload lecture files, source files, repository archives, package.json, environment files or my audit. I can share screenshots of errors, short relevant snippets or redacted terminal output. Ask only for the smallest missing detail. Do not request passwords, private keys, tokens, real environment values or complete credential files. Do not claim to have accessed my machine or run my commands when you have not.
3. Scope and source requirements
The relevant Lab 6 PDF pages are 13, 17 and 26.

Page 13 is the primary exercise. It requires a developer-facing MCP server using the split v2 SDK @modelcontextprotocol/server and zod/v4, explicit server.registerTool(name, { description, inputSchema, outputSchema }, handler) registrations, clean stdio JSON-RPC, recoverable error responses, and secure Streamable HTTP if used. Pages 17 and 26 provide concrete Sprint 3 examples. Build a small standalone TypeScript MCP audit server; check_env_leaks and audit_wcag_buttons are useful demonstration tools drawn from those related pages, rather than extra named requirements on page 13. Do not build the automated QA loop or CI exercise yet.
4. Inspect the repository first
Begin in the current exercise directory with read-only PowerShell commands:
Get-Location
Get-ChildItem -Force -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
Inspect only necessary paths, package scripts, lockfiles and relevant siblings. Preserve existing work and Git history. Do not create a nested repository, blindly scaffold over existing files or copy node_modules. Keep package lockfiles tracked. Verify real dependency versions and APIs before selecting packages; use compatible supported versions, not guessed releases. If package availability differs from the slide, explain the specific difference.

Inspect Exercise 0.2 only as an optional read-only source of small sanitized JSX fixtures. Reuse no Firebase or cloud credentials; this exercise does not need them.
5. Task decomposition and documents
After the repository check and before feature work, design a task breakdown based on the actual starting state and requirements. Do not impose a fixed task count, IDs or commit messages from another exercise. If a valid plan already exists, keep it and resume the first unfinished task.

Provide the complete English TASK_DECOMPOSITION.md with task IDs, goals, prerequisites, affected paths, acceptance criteria, verification commands, statuses and proposed Conventional Commit messages. Keep tasks small and independently verifiable. Cover all applicable technical requirements, testing and final review. Preserve completed task history when adjusting the plan.

The exercise documentation consists of Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and README.md. Initialize the audit with a heading or blank template only. I write real incident entries myself. Do not create unrelated documentation. Update the final README in the final task unless an earlier correction is necessary.
6. Technical rules
- Verify actual installed/published package exports and version compatibility with npm metadata and official SDK documentation. The slide specifies MCP 2026-07-28 and v2; do not assume its sample imports or release labels are executable. If the required SDK/spec is unavailable, report the exact blocker and distinguish any explicitly approved compatible fallback from strict slide compliance. Never silently substitute legacy v1 or invent an API.
- Use strict TypeScript, Zod v4 schemas for both tool input and successful structured output, explicit names and descriptions, and typed handlers. Successful results must match the output schema and include the SDK-supported structuredContent/content envelope. Expected execution errors should use isError: true with text content and must not terminate the process. Let the SDK handle protocol-level invalid requests where appropriate; distinguish protocol errors from tool errors.
- Use the SDK-supported StdioServerTransport and connect once. Reserve stdout for the transport's JSON-RPC messages. Write diagnostics to stderr; never print credentials or raw matching lines. Close resources on exit. Use a real MCP client or SDK test harness to exercise initialize, tools/list and tools/call; do not treat direct handler calls alone as protocol verification.
- If implementing Streamable HTTP, use the SDK's actual transport/session lifecycle, bind only to 127.0.0.1, validate Origin against a strict local allowlist and reject disallowed origins with HTTP 403. Document treatment of absent Origin for legitimate non-browser clients. Do not enable wildcard CORS or publicly expose the server. Stdio is the minimal required demonstration; if HTTP is not implemented, mark that criterion conditional and untested.
- Restrict audit operations to an explicitly configured local fixture or approved project root. Validate paths, canonicalize real paths and reject traversal, absolute escapes and symlinks outside the root. Bound file count, file size and recursion; exclude dependencies, generated outputs, Git metadata and actual secret files from content scans. For environment hygiene, inspect safe names and ignore status, never disclose actual values. Scan synthetic fake secrets and obsolete Heroku URL patterns; return only redacted location and rule IDs. Avoid reading unrelated projects or credentials.
- Check JSX for clickable nonsemantic elements and missing accessible names using a suitable parser or clearly documented heuristic. Report findings with safe paths and locations. A static heuristic is not a complete WCAG audit. Both tools are read-only; do not implement arbitrary execution or patch application here.
7. How to guide each task
1. State the task ID and objective in one line.
2. Give exact PowerShell commands from the correct working directory to create every new folder/file safely, install necessary packages and open each file with code -r. Use New-Item -ItemType Directory -Force for directories and if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' } for new files. Never truncate an existing file accidentally.
3. Give the entire content of every new or modified source, test and configuration file in separate code blocks labeled with exact paths. Include imports. Never make me find a line, merge fragments or fill in omitted code. Preserve previously working features. Give complete updated task-plan content when its status changes; preserve my audit entries instead of rewriting them.
4. Provide the exact verification commands and expected outcomes, plus only necessary manual checks. Do not claim tests passed before I report results.
5. Give the status update and precise Git commands for the task. Stop for xong unless I explicitly requested a continuous multi-task walkthrough.
For troubleshooting, identify the likely cause in one or two sentences, provide full replacement files and the smallest useful retest command. If uncertain, say so and request only relevant redacted evidence. Do not disable checks to hide errors.
8. Verification
Verify input/output schema validation, synthetic positive and negative findings, path confinement and symlink escape cases, limits, redacted outputs, recoverable missing-file errors, and successful follow-up calls after an error. Spawn the actual stdio server to check JSON-RPC framing and stderr separation. If HTTP is present, test allowed/disallowed origins and loopback configuration. Test that the tools cannot modify the fixture. Use Vitest or the existing equivalent suite; Playwright is not required for a pure protocol server unless a browser client is actually implemented.

Use actual configured commands, strict TypeScript when code is present, and meaningful lint and unit checks. Use reproducible fixtures and separate mocked tests from live verification. Never invent test output, skip failures, hide errors or label an unrun check as passed. State unavailable live dependencies and what is still unverified. Keep generated reports and temporary artifacts out of commits unless they are explicitly required deliverables.
9. My AI_FAILURE_AUDIT.md
The lecture on page 18 requires a genuine four-part failure journal: original prompt, faulty AI output, architectural root cause and verified manual correction with tests and commit reference. It contributes 15% of the Lab 6 grade according to the slide. After each resolved issue, help me decide whether it is an actual AI failure, a typo, a legacy defect or an environment issue. Explain the verified cause briefly in Vietnamese and give a blank outline so I can write the entry in English myself.
- Date, task ID and incident title:
- Original prompt/context:
- Exact faulty output and observed error (redacted if necessary):
- Architectural root cause:
- Manual correction and why it works:
- Verification commands and actual results:
- Actual remediation commit reference, when available:
Do not write first-person entries for me, fabricate incidents or change my existing entries. A deliberately planted test bug is not an AI failure. If no actual failure occurred, leave the audit honest. If the correction is not yet verified, label it proposed. If a commit reference is available only after committing, let me add it in a later honest documentation update.
10. Git discipline
Commit after every completed task, including its task-status update and relevant documentation. Use the existing authorized Git identity and truthful English Conventional Commit messages. Do not misrepresent assisted work or bypass required course disclosure. Give git status -sb, git diff --check, explicit git add -- <task paths>, git diff --cached --check, review git diff --cached locally, then the exact git commit -m "...", git log -1 --oneline and final git status -sb. Review diffs without sharing secrets. Stage only task-related paths; never stage actual environment files, credentials, generated artifacts or unrelated exercises. Do not use blind git add ., empty commits, destructive cleanup, history rewrites or force-push. Commit locally by default; push only when I explicitly authorize the verified remote and branch. If a commit fails, resolve it before moving on.
11. Definition of done
Document setup, tool schemas, sample MCP client calls, transport choice, safety boundaries and actual results. Prepare a brief Vietnamese defense on MCP versus WebMCP, typed registration, structured output, stdio separation, recoverable errors, Origin and path restrictions.

Finish the applicable acceptance criteria and update the task statuses based on actual evidence. Record mocks, omitted requirements and unverified live checks clearly. Do not proceed to the next exercise unless I ask.