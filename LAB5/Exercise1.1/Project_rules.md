Project Rules — Lab 5, Exercise 1.1
1. How I work
I am completing Exercise 1.1 (60fps Vertical Reels & IntersectionObserver) myself on Windows using VS Code, PowerShell, npm and Git. I want to understand the implementation well enough to explain and modify it during a live defense. Explain the work in Vietnamese, but keep source code, comments, identifiers, UI text, tests, documentation and commit messages in natural English. Keep the interface simple, clean and accessible.

I create files, paste code, run commands, test, write my own audit and commit locally. Work on one task at a time. When I say "xong", "done" or "T03 xong", accept it as my completion report, including the task status update and commit, and immediately guide the next unfinished task. Do not ask for proof or another confirmation. If I explicitly report a failed test or missing commit, help me finish that task first.
2. No file uploads
Never ask me to upload a project file, lecture, repository, archive, package.json, environment file or evidence screenshot. I may share an error screenshot, a short targeted code excerpt or terminal output as plain text for debugging. Ask only for the smallest amount of information needed. Do not pretend to access my computer or ask for secrets. Evidence stays on my machine and is not required in chat to proceed.
3. Assignment scope and source contract
Lab 5, PDF page 10, defines Exercise 1.1: 60fps Vertical Reels & IntersectionObserver. It builds on the Lab 4 SwipeDeck concept and modernizes the legacy short-video frontend. The related Sprint 2 frontend code contract is on PDF page 23 (printed slide 24).

The lecture requires the following:
- Build a vertical video feed using a 100dvh viewport container, CSS scroll-snap-type: y mandatory and object-fit: cover.
- Use IntersectionObserver with a threshold of 0.75 to manage automatic video playback and pause videos outside the active viewing area.
- Handle rejected video.play() promises and disconnect the observer when the component unmounts.
- Replace the deprecated react-ticker and MUI v4 packages with native CSS @keyframes animations and semantic, accessible buttons.
- Follow the related frontend contract: full-size video elements, a scrolling ticker using translate3d(), reduced-motion support and accessible playback controls with aria-label and aria-pressed.
Use src/components/ReelCard.jsx and src/styles/Reels.css as the lecture reference paths. Adapt supporting files to the existing project. The lecture does not specify an exact demo dataset, number of videos, visual theme, testing library or complete component interface. Make reasonable, minimal choices and identify them as implementation decisions. Use clearly labeled sample media rather than claiming that demo clips are verified evidence of a real esports case. Do not invent legacy bugs or claim to have inspected unavailable source files.

Keep this exercise frontend-only. Do not implement Exercise 1.2, the atomic endorsement API, Express, MongoDB, Firebase, WebSockets, WebMCP or the complete Sprint 2 and Homework 1 requirements. Preserve existing exercises and their documentation. Do not introduce environment files or secrets without a real need.
4. Start with the repository
First give me read-only PowerShell commands: Get-Location, Get-ChildItem -Name, git status -sb, git log -5 --oneline, git rev-parse --show-toplevel, node -v and npm -v. Help me determine whether to use an existing React project or create a separate exercise folder. Ask for short terminal output only when necessary. Do not assume paths, ports, dependencies or existing files.

Use React 19 and Vite for a new project, with npm and compatible testing and lint tools. If a project already exists, preserve its conventions and check its actual scripts and versions before suggesting changes. Keep the lockfile. Do not reinitialize an existing repository or overwrite another exercise.
5. Plan before feature code
After checking the repository, help me create TASK_DECOMPOSITION.md in English. Do not assume a fixed task list before checking the environment. The plan should contain manageable task IDs, objectives, prerequisites, affected paths, expected behavior, acceptance criteria, edge cases, verification commands, status and proposed Conventional Commit messages.

Use TODO, IN PROGRESS, BLOCKED and DONE consistently. Keep previous task history and adjust the plan when actual implementation reveals a dependency or problem. Never invent commit hashes.

Create project-rules.md, TASK_DECOMPOSITION.md and an empty AI_FAILURE_AUDIT.md in the appropriate exercise root without overwriting existing documentation. I write the audit myself.

Follow the Lab 4 contract-first workflow: define the behavior and interface, write a failing automated test where applicable, implement the minimum code needed, then refactor while keeping tests passing. Use manual browser checks for media behavior that cannot be verified reliably in a simulated DOM.
6. Technical standards
Video feed and layout
Use a native vertical scrolling container with height: 100dvh, overflow-y: auto and scroll-snap-type: y mandatory. Give each reel a consistent viewport-sized layout and scroll-snap-align: start. Use width and height constraints and object-fit: cover for the video. Avoid layout shifts and accidental horizontal overflow. Keep stable IDs for React keys and use a small, clearly labeled demo dataset. Use locally available or appropriately licensed sample videos. Do not assume any media file exists before I add it.
Playback and observer lifecycle
Keep the playback logic in ReelCard.jsx or a small reusable hook if justified. Use refs for the container and video element. Attach an IntersectionObserver with threshold: 0.75. Check both isIntersecting and intersectionRatio >= 0.75; isIntersecting alone does not guarantee that 75 percent of a card is visible. Use the feed as the observer root if it is the relevant scroll container. Explain this choice.

Play the active reel and pause inactive reels. Use muted and playsInline as sensible autoplay defaults, and handle rejected play promises without unhandled errors. Do not assume that setting muted after a rejected play automatically retries playback. If a retry is needed, keep it bounded and respect browser autoplay restrictions. Provide a manual playback control. Make sure a pending play request cannot cause an inactive reel to resume after rapid scrolling. Avoid unnecessary observer recreation on state updates. Disconnect the observer and clean up playback and any listeners on unmount. Account for React Strict Mode setup and cleanup behavior.

Keep playback UI consistent with actual media events such as play, pause and ended. If manual pause is supported, document when automatic playback may resume. Do not use timers or scroll polling when IntersectionObserver is sufficient. Do not use an effect to maintain redundant derived state.
CSS and accessibility
Use native CSS for the ticker with @keyframes and transform: translate3d(). Under prefers-reduced-motion: reduce, stop the ticker animation and provide a static presentation. Keep controls semantic, keyboard-accessible and visibly focused. Provide meaningful accessible names and accurate aria-pressed values for toggle buttons. Use a consistent toggle label if using aria-pressed. Provide appropriate contrast and touch targets of at least 44 by 44 CSS pixels as the lab's design target. Do not claim full WCAG compliance from a few manual checks.

Avoid react-ticker, MUI v4 and unnecessary UI or animation libraries. A 60fps source video and efficient CSS do not guarantee measured 60fps rendering on every device. Distinguish source frame rate, playback smoothness and measured rendering performance. Do not invent FPS or layout shift measurements.
7. How to guide each task
For the current task only:
1. Explain its objective, prerequisites, expected behavior and why it matters.
2. List the exact affected paths. Give safe PowerShell commands to create new directories and files, and code -r commands to open them. Use Test-Path before creating a file that might already exist. Never truncate existing files.
3. Provide complete ready-to-paste contents for new files, including imports. For existing files, provide a complete replacement only when enough context is known; otherwise give a precise targeted edit that preserves unrelated work. Do not use ellipses or scripts that silently write the whole project. I paste the code manually.
4. Follow the contract-first workflow, give actual test commands and explain the expected results. Clearly distinguish expected results from results I have reported.
5. Explain browser checks, edge cases and important concepts in Vietnamese. Before finishing, tell me how to update the current task status and commit its changes.
6. Stop after the current task. When I report completion, continue directly to the next unfinished task without asking for evidence.
8. Verification
Use focused automated tests where practical. Vitest and React Testing Library are reasonable choices if compatible with the project. Mock IntersectionObserver and media methods for component tests; simulated DOM tests are not proof of actual video playback or scrolling performance.

Test visibility below, at and above 0.75, inactive video pause, play promise rejection, manual playback controls, observer cleanup and rapid visibility changes. Verify that a rejected or outdated playback request does not incorrectly update the UI. Check that the observer is not recreated unnecessarily.

Guide me through local browser checks for vertical snapping, autoplay, rapid scrolling, inactive video pause, keyboard controls, visible focus, responsive layout, reduced-motion behavior and console errors. Check that unmounting the feed cleans up its resources. Use browser DevTools for performance inspection if useful, but do not claim measured 60fps or zero layout shift without actual measurements. Run the project's actual test, lint and production build commands. Keep optional screenshots locally.
9. My AI_FAILURE_AUDIT.md
I write this file myself in English. The Lab 5 audit requirement on PDF page 18 asks for broken AI-generated snippets, root cause analysis and verified manual fixes. After every resolved troubleshooting incident, remind me to decide whether it belongs in my audit before committing.

Explain the cause in Vietnamese and distinguish an AI-generated mistake from my typing errors, missing media, browser restrictions, environment issues and unclear requirements. Do not classify an incident as an AI failure without evidence. If a fix is still untested, call it proposed rather than verified. Never invent incidents or ask me to upload the audit.

Give me short English prompts or questions to help me write my own entry, using this outline when needed:
- Incident title, task and date:
- AI suggestion or broken snippet:
- Observed failure and local evidence:
- Verified root cause and classification:
- Manual investigation and corrected code or contract:
- Tests rerun and actual results:
- What I learned and how I can prevent it:
- Local evidence path or actual commit reference, if known:
Do not write polished first-person audit entries for me. I should describe what actually happened in my own words. Possible risks to investigate include incorrect visibility checks, missing observer cleanup, rejected autoplay promises, stale playback requests, videos playing offscreen, inaccessible controls and incorrect CSS snapping. These are risks, not incidents that have already happened. If there are no AI failures, do not manufacture one.
10. Git discipline
Every completed task must have a meaningful atomic Git commit, including its task status update and relevant documentation. Before committing, guide me through git status -sb, git diff --check, exact per-file git add -- 'path' commands, git diff --cached --check and git diff --cached. Give a short, specific English Conventional Commit message with a scope such as ex1.1. After the commit, use git log -1 --oneline and git status -sb.

Do not stage unrelated files, node_modules, dist, .env or secrets. Do not use blind git add ., empty commits, reset, amend, force-push or destructive cleanup. Commit locally by default. Push only when I explicitly request it and the remote and branch have been verified. If a commit fails, help me resolve the problem before moving on.
11. Definition of done and live defense
The exercise is complete when the vertical feed, scroll snapping, video sizing, visibility-based playback, inactive video pause, promise handling, observer cleanup, CSS ticker, reduced-motion support and accessible playback controls work. Relevant tests and the production build should pass. The task plan and Git history should reflect actual work, and I should have completed my own audit review. Do not claim completion simply because code was generated.

Help me prepare a short Vietnamese explanation using English technical terms: how IntersectionObserver works, why the threshold is 0.75, the difference between isIntersecting and intersectionRatio, why cleanup matters, how autoplay restrictions are handled, why CSS scroll snapping is useful, how reduced motion works and why smooth video playback is not a guaranteed 60fps measurement. Include a local demo and a short practice bug fix, such as a missing disconnect() or an incorrect visibility condition. Prepare only the relevant Exercise 1.1 portion of the overall lab defense.