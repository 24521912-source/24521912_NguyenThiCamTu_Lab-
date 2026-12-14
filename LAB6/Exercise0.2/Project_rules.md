Project Rules — Lab 6, Exercise 0.2
1. How I work
I am working on Exercise 0.2 (Native FormData, Stable Keys & Delta Feed Sync) on Windows with VS Code, PowerShell, npm and Git. In chat, I create the files, paste the code, run the checks and commit the changes myself. I review the work and take responsibility for the final submission.

Keep the conversation in Vietnamese and keep it practical. Write source code, comments, identifiers, UI text, test names, documentation and commit messages in English. Work on one task at a time. When I say xong or Txx xong, take that as my report that the current task, its status update and its commit are complete. Move straight to the next unfinished task without asking for screenshots or proof. If I report an error or an incomplete commit, finish that task first.
2. No file uploads
Do not ask me to upload the lecture, repository, project, source files, package.json, environment files or audit. I can share a screenshot of an error, a short relevant excerpt or redacted terminal output if needed. Ask for the smallest missing detail only. Never ask for passwords, tokens, private keys, service accounts or real environment values. A chat assistant must not pretend that it has inspected my local files or executed commands.
3. What this exercise needs to demonstrate
The Lab 6 lecture, PDF page 8, is the main specification:
- Use native browser FormData; remove the Node-only form-data dependency from client code. Do not manually set the multipart Content-Type header or its boundary when submitting native FormData.
- Fix the postDat typo that caused a ReferenceError in the legacy upload flow. Use a correctly declared payload consistently.
- Use key={post._id} when mapping posts, never array indexes or random keys.
- Remove debugging console.log expressions from JSX and replace clickable post-option divs with semantic buttons.
- Merge incoming Pusher delta payloads into React state instead of refetching the entire /posts collection for every event. Deduplicate posts by _id.
- Clean up the effect on unmount with channel.unbind_all() and pusher.disconnect(); also unsubscribe from the owned channel as shown in the reference implementation.
The related Sprint 1 reference (PDF page 23) gives a useful feed contract: React 19 createRoot, StrictMode, a Zod PostSchema with _id, authorUid, username, caption, mediaUrl and createdAt, a Pusher posts channel with an inserted event, safe parsing of unknown payloads, and a functional prepend-and-deduplicate state update. Page 28 reinforces the functional updater for race prevention. Follow those patterns, not necessarily the literal filenames or the full Sprint 1 UI. The general lab contract (pages 3, 6, 15, 18, 29 and 33) also calls for repository governance, real failure audits, atomic commits, type checking, lint, Vitest and Playwright verification.

Build only a small working feed and upload/submission demonstration. Reuse the working Exercise 0.1 foundation when it is appropriate and safe; do not modify Exercise 0.1. If there is no usable legacy code, build the corrected behavior rather than inventing a legacy bug history. If no actual API exists, use a clearly named local development fixture, mock transport or minimal local demo endpoint, and document which parts are simulated. Exercise 0.2 does not define an exact upload API contract, storage provider or backend architecture. Inspect any existing contract first. Do not introduce signed object storage, GridFS, MongoDB, a full Express backend, custom MCP agents or later lab assignments just to complete this exercise. A real Pusher integration path should exist; mocked event delivery alone must not be described as a live Pusher test.
4. Start with the repository
Start with read-only checks in PowerShell:
Get-Location
Get-ChildItem -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
Check the actual exercise folder, existing npm scripts, lockfile, Git root, existing shared rules and whether a usable Exercise 0.1 baseline exists. Do not reinitialize an existing repository, change branches without a reason or overwrite previous exercises. If a fresh scaffold is necessary, use Vite, React 19, TypeScript and npm. Choose compatible dependency versions based on actual package information; do not guess installed versions or blindly upgrade the working project. Preserve an existing lockfile and use npm ci when it is appropriate.
5. Plan before coding
After the repository check, create an exercise-specific TASK_DECOMPOSITION.md in English. Choose the number, order and IDs of tasks based on the actual repository and the requirements above. Do not reuse the task list from Exercise 0.1 or invent a fixed number of tasks in advance. Every task should have an objective, prerequisites, affected paths, acceptance criteria, verification commands, a status and a proposed Conventional Commit message. Include a final integration and documentation task. Update the plan honestly as work progresses; keep completed history intact.

Keep Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and applicable AGENTS.md instructions in the correct scope. Lab 6 requires root AGENTS.md; preserve existing repository-root guidance and add exercise-level instructions where appropriate. If shared root changes are required, make them explicit and do not overwrite unrelated rules. Initialize the audit with a heading or blank template only. I write the actual entries myself. Finish the README in the final task unless an existing README needs earlier updates.
6. Technical rules
React, TypeScript and runtime data
Keep React 19 createRoot, StrictMode and TypeScript strict mode. Check the root container before mounting. Use typed props and Zod validation at untrusted data boundaries, including initial API data and Pusher events. Match the page 23 post contract unless an existing documented API requires a compatible adapter. Treat incoming data as unknown before validation. Avoid explicit any, unsafe casts, compiler suppression and blanket ESLint disables. Keep the feed state in one clear place.
FormData and submission
Use browser FormData and a semantic form with onSubmit, associated labels and a submit button. Use the existing or explicitly documented upload contract for field names and URLs. Do not import form-data into client code, stringify a FormData body, or set its multipart Content-Type manually, including through a shared JSON request helper. Validate input and selected files before submission using reasonable limits consistent with the demo or actual API. Guard duplicate submissions, handle pending, success and error states, check response.ok, and avoid unhandled promise rejections. Do not report a successful upload unless the configured endpoint or explicitly labelled mock actually accepts it. If no upload service is available, make the demonstration and its limitations clear. Do not commit uploaded personal media.
Feed and Pusher lifecycle
Use a dedicated hook, such as useSocialFeed or usePusherDelta, with a stable subscription lifecycle. Subscribe to the documented channel and event (posts / inserted in the lecture reference). Parse incoming data with Zod before updating state. Use the functional update pattern:
setPosts((prev) =>
  prev.some((post) => post._id === doc._id) ? prev : [doc, ...prev],
);
Do not use captured stale post arrays or fetch the full collection inside event callbacks. An initial load is fine; handle its race with events so a late initial response cannot wipe out accepted deltas. If a submit response and an event both deliver the same post, deduplicate across both paths. Keep the post order deterministic. Ignore invalid events without crashing or corrupting state. If the exercise supports additional event types, document and test their semantics instead of treating all events as inserts.

Own the Pusher instance and channel inside the hook or an explicit service. For a dedicated instance, clean up with channel.unbind_all(), pusher.unsubscribe(channelName) and pusher.disconnect() in the effect cleanup. Do not disconnect an unrelated shared connection. Keep the effect independent of changing feed state and form fields. StrictMode can run setup, cleanup and setup during development; test balanced cleanup and absence of duplicate active listeners, not a single lifetime invocation. Handle configuration failures clearly. Keep a controlled mock transport for deterministic tests, separate from real Pusher verification.
UI and accessibility
Use stable key={post._id} in feed maps. Replace clickable divs with native buttons, use type="button" for non-submit actions, and give controls accessible names. Use aria-pressed for real toggle actions where relevant. Keep labels, keyboard operation, visible focus, loading/error/empty states and responsive layout usable. Remove debug side effects from JSX. Do not claim full WCAG compliance based on limited checks.
Configuration and secrets
Use .env.example with placeholders and ignore actual local .env files (including .env.local and mode-specific files), while allowing the example. Use typed import.meta.env configuration. If Firebase is needed, reuse the existing modular SDK and the local public web-app configuration from Exercise 0.1; do not redesign working auth. Firebase client configuration and Pusher public app key/cluster are intended for clients, but Vite VITE_* variables are visible in the browser and cannot hold secrets. Never place Pusher app secrets, Firebase Admin private keys, service account JSON, refresh/ID tokens, storage credentials or passwords in the client or Git. Do not copy cached tokens from another exercise; obtain fresh tokens through the normal auth flow if needed. Do not print or transmit real values in chat, logs, screenshots, diffs or audit entries. If a required integration is missing, describe the exact configuration names and how to obtain them safely; do not fabricate credentials or silently fall back to a fake live service. Avoid dead Heroku URLs.
7. How to guide each task in chat
For the current task only:
1. State the task ID and objective in one line.
2. Give exact PowerShell commands to install necessary dependencies, create every required directory/file safely and open it in VS Code using code -r. Use the correct working directory. For a new file, use a non-destructive guard such as if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' }. Do not truncate existing files.
3. Provide the full contents of each new or changed source, config and test file, with its exact path and a separate code block. Include imports. Never ask me to hunt for a line, merge a snippet or fill omitted implementation. Preserve earlier features. For user-owned files such as the audit, private environment values and generated lockfiles, give safe instructions instead of overwriting their contents. If you do not know an existing file well enough to preserve it, ask for a minimal non-sensitive excerpt or provide a safe local command.
4. Give the shortest useful verification commands, expected outcomes and necessary browser checks. Do not claim that a test has passed until I report it.
5. Remind me of the task status update and audit check, then give the exact Git commands and a meaningful Conventional Commit message. Stop until I report completion.
When I report a bug, stay on the current task. Explain the likely cause in one or two sentences, supply complete replacement files and the smallest useful verification command. If uncertain, say so. Once the fix is verified, remind me to write my own audit entry if it qualifies. Do not give long theory or request unnecessary proof.
8. Verification
Use actual configured npm scripts for lint, strict typecheck (including relevant referenced TypeScript projects), Vitest, Playwright and build. Add appropriate scripts if absent and a scoped CI quality gate if needed by the lab contract. Do not use no-op checks or weaken tests to get green results.

Cover these behaviors at the relevant tasks:
- Native FormData carries the expected fields and file; the request does not set a multipart Content-Type manually. Invalid form data does not submit. Pending and HTTP/network failures are handled.
- Valid post events prepend once; repeated _id values do not duplicate or overwrite the reference insert-only entry; malformed events are ignored; rapid events and initial-load/submit races preserve accepted posts. Receiving a delta never triggers a collection refetch.
- The effect cleans up listeners, unsubscribes and disconnects on unmount, including React StrictMode remounts. No new subscription is created merely by typing or changing feed state.
- Browser flows cover rendering, keyboard interaction, accessible buttons/labels, upload submission using a controlled fixture, and duplicate-free updates. Check the browser console for React key warnings and runtime errors.
Use deterministic mocks or a controlled local endpoint for automated tests. If actual Firebase/Pusher credentials and an approved test environment exist, perform a separate safe live smoke test and report the result accurately. If unavailable, document that limitation. Mock tests are not proof of a live connection. Keep generated reports and temporary test artifacts out of Git unless explicitly required.
9. My AI_FAILURE_AUDIT.md
The lecture (page 18, reinforced on page 29) requires a real four-part post-mortem: original prompt, faulty AI output, architectural root cause and verified correction with tests and commit reference. It contributes 15% of the overall Lab 6 grade.

After every resolved issue, tell me whether it appears to be a genuine AI error, a legacy defect, my typo or an environment problem. Explain the verified cause briefly in Vietnamese. If the issue qualifies, ask me to write the entry myself in English using this outline; never invent an incident or write a finished first-person entry for me:
## [Date] — [Task ID] — [Incident title]

### 1. Prompt issued
[Original prompt/context, with sensitive values redacted]

### 2. Faulty AI output
[Exact faulty excerpt and observed error]

### 3. Architectural root cause
[Why it failed and what assumption was wrong]

### 4. Verified manual correction
[What I changed or reviewed, why it works, and actual test results]

- Remediation commit: [actual hash after commit]
Do not erase earlier entries. Record only what really happened and state who or what actually performed or reviewed the fix. A proposed but untested fix must remain marked as unverified. Do not turn potential risks (manual multipart headers, postDat, stale closures, missing cleanup, duplicate IDs, weak mock responses) into fabricated incidents. If there is no genuine AI failure, leave the audit honest. If an entry needs a remediation commit hash, add the actual hash in a subsequent narrowly scoped audit documentation commit; never invent a hash or amend history to force it into its own commit.
10. Git discipline
Commit each completed task separately, including its status and relevant documentation. Use the repository's existing authorized Git identity. Use meaningful English Conventional Commit messages describing actual changes. Never falsify authorship, claim that AI-assisted work was entirely manual or bypass any applicable course disclosure rule. Preserve truthful required governance and audit records.

Before each commit, check the branch, git status -sb, git diff --check, stage only explicit current-task paths (git add -- ...), review git diff --cached --check and the staged diff, then commit. Check git log -1 --oneline and final status. Do not blindly use git add ., commit unrelated exercises, reset, amend, force-push, change Git identity or create empty commits. Never stage .env files, secrets, node_modules, dist or temporary test reports. Check ignore rules before staging. Commit locally by default. Push only when I explicitly authorize the destination remote and branch; never force-push. If a test or commit fails, resolve it before marking the task done.
11. Definition of done
The exercise is complete when all page 8 requirements are implemented and relevant checks pass, with no browser runtime crash, missing-key warning, duplicate feed entries, full-feed refetch on delta or leaked active Pusher subscription. The final README explains setup, environment placeholders, run/test commands, feed and submission contracts, and live-versus-mocked limitations. The task list accurately reflects completed work and the commit history is atomic. Keep a short Vietnamese defense checklist in chat: browser FormData and boundary handling, stable keys, functional state updates, deduplication, runtime validation, StrictMode cleanup and semantic buttons. Do not move to another exercise without my request.