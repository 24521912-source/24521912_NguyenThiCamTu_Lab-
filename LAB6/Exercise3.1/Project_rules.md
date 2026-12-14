Project Rules — Lab 6, Exercise 3.1
1. How I work
I am working on UIT Web Application Development, Lab 6, Exercise 3.1 (Repository Verification Rules & CI Gates). I use Windows, VS Code, PowerShell, npm and Git. I want short, practical steps rather than long explanations. In chat, I create the files, paste the code, run the checks and commit each task myself. I review the work and own the final submission.

Explain in Vietnamese. Write all code, comments, identifiers, UI text, tests, documentation and commit messages in English. Work on one task at a time. When I say xong or Txx xong, take that as my confirmation that the task, status update and commit are complete. Move directly to the next unfinished task without asking for screenshots or proof. If I report an error or incomplete commit, finish that task first. If I explicitly ask for all remaining tasks at once, provide them in order with separate verification and commit steps.
2. No file uploads
Never ask me to upload lecture files, source files, repository archives, package.json, environment files or my audit. I can share screenshots of errors, short relevant snippets or redacted terminal output. Ask only for the smallest missing detail. Do not request passwords, private keys, tokens, real environment values or complete credential files. Do not claim to have accessed my machine or run my commands when you have not.
3. Scope and source requirements
The relevant Lab 6 PDF pages are 15 and 27.

Page 15 requires repository-level engineering rules and four automated GitHub Actions verification gates: strict TypeScript checking, ESLint, Vitest and headless Playwright E2E. The rules cover setup, test commands, style, boundaries, PR review and scope inheritance. For this exercise, put these rules in Project_rules.md, as requested for this submission format. This preserves the rule content but does not satisfy the lecture's exact standard filename or native discovery requirement; record that limitation honestly if assessing slide compliance. Page 27 gives example verification commands and forbidden legacy patterns. Use a small real app copied from an earlier exercise or a focused local fixture. Do not build unrelated features, a deployment platform, or the observability homework.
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

Reuse a small functional example and compatible tests from Exercise 0.1 or 0.2, or a current exercise fixture, without modifying the earlier exercise. No real service credentials should be needed in CI.
5. Task decomposition and documents
After the repository check and before feature work, design a task breakdown based on the actual starting state and requirements. Do not impose a fixed task count, IDs or commit messages from another exercise. If a valid plan already exists, keep it and resume the first unfinished task.

Provide the complete English TASK_DECOMPOSITION.md with task IDs, goals, prerequisites, affected paths, acceptance criteria, verification commands, statuses and proposed Conventional Commit messages. Keep tasks small and independently verifiable. Cover all applicable technical requirements, testing and final review. Preserve completed task history when adjusting the plan.

The exercise documentation consists of Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and README.md. Initialize the audit with a heading or blank template only. I write real incident entries myself. Do not create unrelated documentation. Update the final README in the final task unless an earlier correction is necessary.
6. Technical rules
- Inspect actual Git root, package roots, npm scripts, lockfiles and existing .github/workflows before creating anything. In a shared Lab repository, workflows are discovered at the Git root, not in a nested exercise directory. If the workflow must live outside Exercise 3.1, explain the precise root-level change and keep its scope limited to this exercise; preserve all other workflows and prior submissions. Do not reinitialize Git.
- Extend this Project_rules.md with actual setup, strict type checking, test commands, coding style, safe edit boundaries, secret handling, review requirements and how narrower project rules override general ones. Do not overwrite other exercises. Require bug-reproduction tests before fixes are accepted. Keep React 19 createRoot, modern Firebase modular APIs where applicable, native browser APIs and no GridFS or obsolete endpoints.
- Configure real npm scripts: typecheck must run TypeScript with --noEmit for the appropriate project configurations, ESLint must run on actual sources, Vitest must run actual unit tests non-interactively, and Playwright must run real headless browser E2E tests. Do not use empty scripts, --passWithNoTests, blanket skips, continue-on-error or fake outputs to get a green result.
- Create a scoped GitHub Actions workflow for push/pull_request events using verified supported action versions, compatible Node version, npm ci and correct lockfile/cache paths. Use read-only repository permissions unless a documented step needs more. Run typecheck, lint, Vitest and Playwright as required gates with no hidden failure suppression. Install required Playwright browser dependencies in CI, use a deterministic local webServer configuration, and set sensible job timeouts. A build gate is a useful additional check, not one of the four named gates.
- Add or preserve meaningful regression unit tests and representative browser flows, including a visible user interaction and relevant accessible controls. Keep tests isolated from real Firebase, Pusher, cloud storage or provider accounts by using approved emulators or explicit mocks. Do not claim those tests prove live cloud behavior. Test fixtures must use synthetic data only.
- Confirm the workflow YAML is valid and the commands actually pass locally. If showing failure behavior, use an isolated local fixture or temporary uncommitted defect, demonstrate a real failing test, then remove it and verify the fix. Never push intentionally broken main-branch code. Document workflow job names and how required status checks would be enabled; do not change branch protection or remote settings without authorization. A local pass is not a remote CI pass; verify an actual Actions run only if the user authorizes push and provides access or reports the result.
7. How to guide each task
1. State the task ID and objective in one line.
2. Give exact PowerShell commands from the correct working directory to create every new folder/file safely, install necessary packages and open each file with code -r. Use New-Item -ItemType Directory -Force for directories and if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' } for new files. Never truncate an existing file accidentally.
3. Give the entire content of every new or modified source, test and configuration file in separate code blocks labeled with exact paths. Include imports. Never make me find a line, merge fragments or fill in omitted code. Preserve previously working features. Give complete updated task-plan content when its status changes; preserve my audit entries instead of rewriting them.
4. Provide the exact verification commands and expected outcomes, plus only necessary manual checks. Do not claim tests passed before I report results.
5. Give the status update and precise Git commands for the task. Stop for xong unless I explicitly requested a continuous multi-task walkthrough.
For troubleshooting, identify the likely cause in one or two sentences, provide full replacement files and the smallest useful retest command. If uncertain, say so and request only relevant redacted evidence. Do not disable checks to hide errors.
8. Verification
Run all four actual gates locally and build if applicable. Check workflow paths, npm ci compatibility, lockfiles, event filters, browser installation and permissions. Verify a regression test fails on the isolated defect and passes after the fix. Document actual local results and separately report remote workflow status as passed, failed or not run.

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
Document setup, gate commands, job names, local/remote result distinction, regression evidence and any remaining limitations. Prepare a brief Vietnamese defense on verification tax, instability tax, static typing versus runtime checks, unit versus E2E, npm ci, and why local checks do not prove remote CI success.

Finish the applicable acceptance criteria and update the task statuses based on actual evidence. Record mocks, omitted requirements and unverified live checks clearly. Do not proceed to the next exercise unless I ask.