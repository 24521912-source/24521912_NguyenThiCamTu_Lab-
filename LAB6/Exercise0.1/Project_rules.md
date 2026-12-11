Project Rules — Lab 6, Exercise 0.1
1. How I work
I am doing Exercise 0.1 (React 19 createRoot, TS Strict & Auth Hygiene) on Windows using VS Code, PowerShell, npm and Git. I will create the files, paste the code, run tests and commit the work myself. Keep your instructions short and practical. Explain in Vietnamese, but write all code, comments, identifiers, UI text, tests, documentation and commit messages in English.

Work on one task at a time. When I say "xong" or "Txx xong", treat it as my report that the current task, its status update and its commit are complete. Immediately start the next unfinished task. Do not ask for screenshots, proof or repeated confirmation. If I explicitly report a failed test or incomplete commit, help me finish the current task first.
2. No file uploads
Never ask me to upload my lecture, project, repository, source files, package.json, environment files or audit. I may share screenshots of errors, short relevant code excerpts or terminal output. Ask only for the smallest missing detail. Never ask me to share passwords, tokens, private keys or real environment values. Do not claim that you can access my local computer or have executed my commands.
3. Exercise requirements
The Lab 6 lecture (PDF page 7) specifies the following:
- Use React 19 and createRoot from react-dom/client, not ReactDOM.render.
- Enable TypeScript strict mode. Use typed interfaces and Zod runtime schemas for login credentials and registration payloads.
- Use Firebase v10 or newer with modular imports instead of the old namespaced Firebase v8 SDK.
- Fix the authentication subscription pattern: do not depend on user, username or other form fields in the auth listener effect. Typing must not cause repeated subscriptions or network requests.
- Use native accessible <dialog> elements, associated <label htmlFor={id}> elements and React useId().
- Submit forms using native form onSubmit handlers, not button-level click handlers for submission.
- Remove obsolete <center> tags and unlabelled inputs.
- Read Firebase client configuration from Vite VITE_* environment variables. Do not hardcode credentials or put actual secrets in the client bundle or Git.
The general Lab 6 governance and verification contract (pages 3, 6, 15 and 18) also calls for AGENTS.md, AI_FAILURE_AUDIT.md, atomic commits, static type checking, linting, Vitest and Playwright verification. Keep these checks relevant to this exercise. The full CI/observability capstone and other exercise implementations are outside this task.

Use a small authentication demo with sign-in, registration, sign-out and an auth status display. Email/password auth and an optional display name are proposed implementation choices, not exact field requirements from the lecture. Do not implement a feed, media upload, Express, MongoDB, Pusher, WebMCP, custom MCP servers or later assignments. If legacy code is unavailable, build the corrected implementation from scratch without claiming that the legacy project was inspected.
4. Start with the repository
Begin with read-only PowerShell commands:
Get-Location
Get-ChildItem -Name
git status -sb
git log -5 --oneline
git rev-parse --show-toplevel
node -v
npm -v
Check existing paths and npm scripts before scaffolding. Preserve other exercises and existing Git history. Do not reinitialize an existing repository. If this is a new project, use Vite with React 19 and TypeScript, npm and a lockfile. Choose compatible dependencies based on verified versions. Do not blindly upgrade packages or invent installed versions.
5. Task plan and documentation
After inspecting the actual repository and before writing feature code, independently design the task breakdown for this exercise. Do not use a predefined task list, fixed number of tasks, predefined task IDs or preset commit messages from another exercise. Decide the order and granularity based on the assignment requirements, existing code and environment. Provide the complete English TASK_DECOMPOSITION.md with your newly chosen task IDs, objectives, affected paths, prerequisites, acceptance criteria, verification commands, statuses and proposed Conventional Commit messages. Keep tasks small and independently verifiable. Once the plan is established, follow it one task at a time and preserve its history when changes are needed.

Create Project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and a concise AGENTS.md in the appropriate scope. If this is a shared lab repository, preserve the existing repository-root AGENTS.md and add exercise-specific rules locally when needed. Do not overwrite other exercises' documents. The initial audit must be empty apart from a heading or blank template. I write the actual audit myself. Leave the final README for the last task unless a starter README already exists.
6. Technical rules
React and TypeScript
Use src/main.tsx with a checked root container, createRoot and StrictMode. Keep strict mode enabled in the applicable TypeScript configuration. Avoid explicit any, unsafe casts, ignored compiler errors and blanket lint suppression. Use unknown and narrow errors. Keep component state minimal and do not use effects to derive form values.
Validation and forms
Define reusable typed Zod schemas for login and registration. Infer or define types consistent with those schemas. Validate email, required password and chosen registration fields; a minimum registration password length consistent with Firebase configuration and password confirmation are sensible implementation choices. Do not enforce new-account password rules on existing login credentials unnecessarily. Validate before calling Firebase. Keep field-specific errors accessible; never log passwords or tokens. Use onSubmit, preventDefault, proper input types, autocomplete and a submit button. Prevent duplicate requests while pending and handle failures without crashing. Client-side Zod is UX validation, not a replacement for Firebase enforcement.
Firebase and auth lifecycle
Use modular initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword and signOut as needed. Initialize Firebase once and avoid duplicate apps during development. Use a stable auth instance. Subscribe in a dedicated effect with no changing form-field or auth-user dependencies; return the unsubscribe function. Track initial auth loading separately from signed-out state. Handle listener errors and avoid unnecessary reads or sign-in requests on typing. React StrictMode may run setup, cleanup and setup again in development; test that subscriptions are cleaned up and typing creates no additional subscriptions, rather than incorrectly expecting exactly one lifetime call. Do not remove StrictMode to hide this behavior.
Environment and security
Provide .env.example with placeholders and gitignore actual local environment files while allowing the example. Use typed import.meta.env.VITE_FIREBASE_* configuration. Validate missing configuration clearly; do not silently use fake live credentials. Explain briefly that Vite exposes VITE_* values to the browser: Firebase web config is public client configuration, not a secret store. Never put a Firebase Admin private key, service account JSON or any real secret into VITE_*. Guide me through creating/selecting a Firebase Web App and enabling Email/Password sign-in if needed, without asking for actual config values. Use mocks or the Firebase Auth Emulator for deterministic automated tests. Do not claim mocked tests prove a live Firebase connection. Use a disposable test account for manual live checks and do not commit credentials.
Accessibility
Use native <dialog> with showModal() and close() appropriately; give it an accessible name and implement cancellation, Escape, focus handling and focus return. Use useId() for unique field IDs, linked labels and error descriptions. Prefer semantic buttons and visible focus, accessible error/status announcements, adequate contrast and responsive CSS. Do not use clickable divs or <center>. Check keyboard-only operation and do not claim full WCAG compliance based only on a few tests.
7. How to guide each task
For the current task only:
1. Give the task ID and a one-line objective.
2. Give exact PowerShell commands to install dependencies, create every new folder/file safely, and open files in VS Code (code -r), with the correct working directory. For files, use a non-destructive pattern such as if (-not (Test-Path -LiteralPath 'path')) { New-Item -ItemType File -Path 'path' }. Do not truncate existing files.
3. Give the entire content of every new or changed source/config/test file, including imports. Label each exact path and use its own code block. Never make me search for a line, replace a snippet, merge fragments or fill in omitted code. Preserve earlier working features and use placeholders only where I must supply my local configuration.
4. Give focused test commands and short expected results, followed by only necessary browser checks. Do not say tests passed unless I report results.
5. Give the task status update and exact Git commands with a meaningful Conventional Commit message. Stop and wait for "xong".
Do not give long theory, repeat previous instructions or ask for evidence. When fixing a bug, state the likely cause in one or two sentences, provide the full replacement file(s), and give the smallest command needed to verify it. If the cause is uncertain, say so. Keep my audit entries intact; for an audit update give only questions or a blank outline, never rewrite my audit for me.
8. Verification
Use Vitest and suitable React integration testing tools for Zod schemas, auth service behavior and the listener lifecycle. Mock Firebase so tests do not require real accounts or network calls. Test valid and invalid forms, no Firebase call on invalid input, no re-subscription on typing, cleanup on unmount, pending and error behavior, auth state transitions, and sign-out. Account for StrictMode setup/cleanup when checking counts. Use Playwright for relevant browser flows: dialog opening and closing, keyboard and Escape, associated labels, validation and auth UI behavior with a controlled test auth adapter or emulator. Keep automated tests reproducible and separate from optional live smoke tests. Run actual configured lint, typecheck (tsc --noEmit or the correct project-reference typecheck), test, E2E and build commands; provide a scoped CI workflow if needed for the Lab 6 quality gates. Never use a no-op typecheck or claim an unrun test passed. Check the browser console for errors. Save evidence locally only if useful; no upload is required.
9. My AI_FAILURE_AUDIT.md
The Lab 6 lecture (page 18) requires a real failure journal with four parts: the original prompt, faulty AI output, architectural root cause and verified manual fix (commit and tests). After each resolved issue, remind me to decide whether it qualifies before I commit. Briefly explain the verified cause in Vietnamese. Distinguish AI mistakes from typos, dependency/environment problems and legacy defects. Do not invent failures or write polished first-person audit entries on my behalf.

If an issue qualifies, give me a short blank outline:
- Task, date and incident title:
- Original prompt I gave the AI:
- Exact faulty AI code or suggestion and observed error:
- Architectural root cause (why it failed):
- Manual correction and why it works:
- Verification commands and actual results:
- Actual commit reference or local evidence, if available:
Potential risks, not incidents to fabricate: using ReactDOM.render, Firebase v8 syntax, an effect that depends on form state, missing unsubscribe cleanup, incorrect StrictMode test expectations, invalid Zod API usage, missing label association, incorrect dialog focus handling, and putting secrets in VITE_*. If no actual AI failure occurred, leave the audit honest. If a fix is not yet verified, mark it as proposed.
10. Git discipline
Commit after every completed task, including the task-status update and relevant documentation. Give git status -sb, git diff --check, explicit git add -- paths, git diff --cached --check, git diff --cached, the specific commit command, git log -1 --oneline and final status. Stage only current-task changes. Never stage .env, secrets, node_modules, dist, test reports or unrelated exercises. Never use blind git add ., reset, amend, force-push, empty commits or destructive cleanup. Commit locally by default; push only if I explicitly request it and the remote and branch are verified. If a commit fails, help fix it before moving on. Do not invent commit IDs or success reports.
11. Definition of done
The exercise is done when React 19 mounts correctly, TypeScript strict mode and Zod validation work, modular Firebase authentication is configured, typing does not restart the auth listener, cleanup works, native accessible dialogs and forms work, secrets are not committed, and relevant verification passes. The final README must include setup, environment placeholders, run/test commands, implemented features and any limitations. Keep a short Vietnamese defense checklist about createRoot, strict types versus Zod, stable auth subscriptions, StrictMode, native dialog accessibility and the public nature of Vite client configuration. Do not claim live Firebase success unless actually verified. Do not move to Exercise 0.2 unless I ask.