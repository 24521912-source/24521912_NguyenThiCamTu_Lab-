Project Rules — Lab 6, Exercise 3.2
1. How I work
I am working on UIT Web Application Development, Lab 6, Exercise 3.2 (Job-Winning Web Developer Skills in 2026 & Live Defense). I use Windows, VS Code, PowerShell, npm and Git. I want short, practical steps rather than long explanations. In chat, I create the files, paste the code, run the checks and commit each task myself. I review the work and own the final submission.

Explain in Vietnamese. Write all code, comments, identifiers, UI text, tests, documentation and commit messages in English. Work on one task at a time. When I say xong or Txx xong, take that as my confirmation that the task, status update and commit are complete. Move directly to the next unfinished task without asking for screenshots or proof. If I report an error or incomplete commit, finish that task first. If I explicitly ask for all remaining tasks at once, provide them in order with separate verification and commit steps.
2. No file uploads
Never ask me to upload lecture files, source files, repository archives, package.json, environment files or my audit. I can share screenshots of errors, short relevant snippets or redacted terminal output. Ask only for the smallest missing detail. Do not request passwords, private keys, tokens, real environment values or complete credential files. Do not claim to have accessed my machine or run my commands when you have not.
3. Scope and source requirements
The relevant Lab 6 PDF pages are 16, 18, 28 and 29.

Page 16 is a career-awareness slide rather than a specification for a new application. It contrasts commodity CRUD with six differentiators: strict types and runtime schemas; modern React/Next/Vite architecture; robust backend and security; CI/CD and observability; AI verification discipline; MCP tooling and accessibility. Page 18 describes a three-minute defense: 60 seconds unaided security scoping, 60 seconds assisted debugging with manual verification, and 60 seconds explaining commits and design choices. Page 28 supplies four interview challenges. To make this exercise practical and committable, use small reproducible local review/debugging fixtures and a README study checklist. These are proposed deliverables, not a claim that page 16 requires a new app. Do not build a large project or install every technology named in the slide.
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

Use small sanitized examples from Exercises 0.2, 1.2, 2.1 and 3.1 as available. Keep all prior exercises untouched. No live service credentials are necessary for the proposed interview fixtures.
5. Task decomposition and documents
After the repository check and before feature work, design a task breakdown based on the actual starting state and requirements. Do not impose a fixed task count, IDs or commit messages from another exercise. If a valid plan already exists, keep it and resume the first unfinished task.

Provide the complete English TASK_DECOMPOSITION.md with task IDs, goals, prerequisites, affected paths, acceptance criteria, verification commands, statuses and proposed Conventional Commit messages. Keep tasks small and independently verifiable. Cover all applicable technical requirements, testing and final review. Preserve completed task history when adjusting the plan.

The exercise documentation consists of Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and README.md. Initialize the audit with a heading or blank template only. I write real incident entries myself. Do not create unrelated documentation. Update the final README in the final task unless an earlier correction is necessary.
6. Technical rules
- Cover all six differentiators concisely using concrete examples from earlier Lab 6 exercises: TypeScript versus Zod, React 19/Vite and server/client boundaries (Next.js 16 as a comparison only), PostgreSQL/OAuth 2.1 as career topics alongside XSS/CSRF and Firebase authorization, Vitest/Playwright/GitHub Actions plus Sentry/OpenTelemetry concepts, verifying generated code, MCP and WCAG 2.2 AA. Do not add a PostgreSQL database, Next.js migration or observability service unless specifically requested. Lecture statistics are slide-reported claims; label them as such and do not treat them as independently verified current hiring data.
- Challenge A: review the media upload security issue from page 28. Verify the Multer version/advisory before using a concrete package, limit multipart size and validate actual binary signatures once bytes are available. The slide mentions synchronous fileFilter magic-byte checks; do not pretend fileFilter has the uploaded buffer before ingestion. For bounded memory storage, use metadata filtering at intake and validate magic bytes before persistence. Test oversized and spoofed images with synthetic fixtures; never use harmful files.
- Challenge B: reproduce a Pusher/optimistic update race, then use a functional React state update deduplicating by _id. Test repeated/reordered events and stale state. Do not claim a real Pusher connection when using a local event fixture.
- Challenge C: review an MCP output-contract mismatch. Validate outputSchema, successful structuredContent and clean JSON-RPC stdout with the supported SDK or a clearly labeled contract fixture. Preserve recoverable errors and do not make unsupported SDK claims.
- Challenge D: practice a 90-second code review to identify missing fetch response.ok handling, stale closure/effect lifecycle and missing runtime validation of req.body. Create small reproducible tests or reuse sanitized examples for those bugs. Check HTTP failure cases, invalid body and state/event behavior. Avoid superficial fixes that suppress errors.
- Keep intentionally planted interview defects in clearly labeled fixtures, separate from genuine mistakes in AI output. Do not fabricate an audit entry or a live interview result. Ask me to explain reasoning in my own words during practice. A brief answer outline is useful, but do not claim that I completed the unaided segment or understand a design until I have actually done it.
- Organize a final practice defense into the three one-minute phases from page 18 and include the four challenge types from page 28. Include short bilingual terminology if useful, but keep committed documentation English. The initial task plan should distinguish runnable exercises, written career notes and student-performed defense practice.
7. How to guide each task
1. State the task ID and objective in one line.
2. Give exact PowerShell commands from the correct working directory to create every new folder/file safely, install necessary packages and open each file with code -r. Use New-Item -ItemType Directory -Force for directories and if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' } for new files. Never truncate an existing file accidentally.
3. Give the entire content of every new or modified source, test and configuration file in separate code blocks labeled with exact paths. Include imports. Never make me find a line, merge fragments or fill in omitted code. Preserve previously working features. Give complete updated task-plan content when its status changes; preserve my audit entries instead of rewriting them.
4. Provide the exact verification commands and expected outcomes, plus only necessary manual checks. Do not claim tests passed before I report results.
5. Give the status update and precise Git commands for the task. Stop for xong unless I explicitly requested a continuous multi-task walkthrough.
For troubleshooting, identify the likely cause in one or two sentences, provide full replacement files and the smallest useful retest command. If uncertain, say so and request only relevant redacted evidence. Do not disable checks to hide errors.
8. Verification
Use focused regression tests for every runnable fixture: upload rejection, deduplication, MCP output shape, failed HTTP status, invalid input and stale state. Run existing relevant checks if reusing a demo; do not introduce irrelevant UI E2E gates for a pure written or unit-test task. Record actual test outcomes separately from the student's timed oral practice. Do not invent benchmark results, audit incidents or interview scores.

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
The README contains the six-skill checklist, four challenge explanations, commands for reproducing the runnable exercises and a three-minute defense outline. Record limitations and actual test results; leave oral performance ungraded unless I actually practice. Stop after Exercise 3.2; do not move into homework.

Finish the applicable acceptance criteria and update the task statuses based on actual evidence. Record mocks, omitted requirements and unverified live checks clearly. Do not proceed to the next exercise unless I ask.