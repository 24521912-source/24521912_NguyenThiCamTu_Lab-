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

## 12. Repository Engineering Rules (Exercise 3.1)

These rules apply to every change inside `LAB6/Exercise3.1` and to its workflow `.github/workflows/lab6-ex31-ci.yml`.

### 12.1 Scope inheritance

1. The repository-level `AGENTS.md` sets general rules for all labs.
2. This file is narrower and overrides the general rules for Exercise 3.1 when they conflict.
3. A direct instruction from the repository owner for the current task overrides both, unless it would weaken a safety or verification rule.
4. Rules never leak sideways: Exercise 3.1 rules do not apply to other exercises, and other exercises are never modified from here.

Limitation: the lecture expects these rules in a standard, natively discovered rules file. This submission keeps them in `Project_rules.md` as requested, so tools that only read the standard filename will not discover them automatically.

### 12.2 Setup

- Node.js 24 and npm 11. Install with `npm ci` from `LAB6/Exercise3.1`; never `npm install` in CI.
- `package-lock.json` is tracked and is the only source of resolved versions. Dependency changes update `package.json` and the lockfile in the same commit.
- `rollup` is pinned to `4.70.2` through `overrides` because Windows Application Control blocked a newer native binary on the development machine.
- Browser for E2E: `npx playwright install --with-deps chromium` in CI. Locally, if the bundled Chromium is blocked, run with `PLAYWRIGHT_CHANNEL=chrome` to use the installed Google Chrome.

### 12.3 Verification gates

| Gate | Command | Required |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` (`tsc --noEmit` for `tsconfig.app.json` and `tsconfig.node.json`) | Yes |
| ESLint | `npm run lint` | Yes |
| Vitest | `npm run test` (`vitest run`, non-interactive) | Yes |
| Playwright E2E | `npm run test:e2e` (headless Chromium, local Vite server on `127.0.0.1:4231`) | Yes |
| Production build | `npm run build` | Additional |

- A change is accepted only when all four required gates pass locally and in CI.
- Forbidden: empty scripts, `--passWithNoTests`, `.only`, blanket `.skip`, `continue-on-error`, `|| true`, disabling strict compiler options, lowering lint rules to hide violations and editing assertions to match wrong behavior.

### 12.4 Coding style

- TypeScript strict mode with `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`. No `any`.
- React 19 with `createRoot` from `react-dom/client`. No `ReactDOM.render`, class lifecycles or legacy context.
- Pure domain logic lives in plain modules (`src/tasks.ts`) and is unit-tested separately from components.
- Prefer native browser APIs and semantic HTML: real `<form>`, `<label>`, `<button>`, checkbox inputs, `role="alert"` and `role="status"` for live feedback.
- Where Firebase is used in other labs, only the modular SDK is allowed. GridFS and obsolete endpoints are not allowed.
- Code, identifiers, comments, UI text, tests, documentation and commit messages are in English.

### 12.5 Tests and bug fixes

- Every bug fix starts with a test that reproduces the bug and fails before the fix. The fix is accepted only when that test passes and no other gate regresses.
- Unit tests cover normal cases, edge cases and invalid input. Component tests use accessible queries (`getByRole`, `getByLabelText`).
- E2E tests drive the real UI through accessible controls and assert visible results.
- Tests use synthetic data only and never call real Firebase, Pusher, cloud storage or provider accounts. Mocked tests do not prove live service behavior.

### 12.6 Safe edit boundaries

- Edit only `LAB6/Exercise3.1/**` and `.github/workflows/lab6-ex31-ci.yml`.
- Do not modify other exercises, other workflows, branch protection or remote settings.
- Do not commit `node_modules`, `dist`, `test-results`, `playwright-report`, coverage, `.env` files or private agent notes.
- Stage explicit paths only. No history rewriting, force-push or hook bypass.

### 12.7 Secrets

- The app needs no credentials. CI uses no secrets and `permissions: contents: read`; checkout does not persist credentials.
- If configuration is ever needed, commit only a placeholder `.env.example`. Real values stay local and are never printed in logs, tests or diffs.

### 12.8 Review requirements

- Changes reach `main` through a pull request when working with others. The PR description lists the gates that were run and their results.
- Required status checks (once enabled by the owner): `Strict TypeScript`, `ESLint`, `Vitest`, `Playwright E2E`. `Production build` is recommended as an additional check.
- A reviewer checks the diff for scope, tests that reproduce fixed bugs, weakened checks and leaked secrets. AI-assisted changes get the same review as any other change.
- A local pass is not a remote CI pass. Remote status is reported only from an actual workflow run.
