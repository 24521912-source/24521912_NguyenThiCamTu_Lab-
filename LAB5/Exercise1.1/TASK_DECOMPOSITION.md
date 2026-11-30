
# Task Decomposition

## Lab 5 - Exercise 1.1
### 60fps Vertical Reels & IntersectionObserver

## Project Objective

Build a responsive vertical video feed using React 19,
CSS scroll snapping and IntersectionObserver.

The feed should automatically play visible videos, pause
inactive videos and provide accessible playback controls
and a native CSS animated ticker.

This exercise focuses only on frontend development.

## Project Environment

- Operating system: Windows
- Editor: Visual Studio Code
- Terminal: PowerShell
- Node.js: v24.14.0
- npm: 11.9.0
- Git: 2.53.0
- Git branch: main
- Repository: MSIS207_Practice
- Exercise directory: Lab5/Exercise1.1
- Frontend: React 19 and Vite (planned)

## Development Workflow

1. Define the expected behavior and interface.
2. Write a failing automated test where applicable.
3. Implement the minimum code needed.
4. Run tests and refactor if necessary.
5. Perform relevant manual browser checks.
6. Review whether any AI failure needs to be recorded.
7. Update the task status.
8. Commit the completed task.

Documentation-only tasks do not require automated tests.

## Task Status

- TODO: The task has not started.
- IN PROGRESS: The task is being implemented.
- BLOCKED: The task cannot continue due to an unresolved issue.
- DONE: The task has been implemented, verified and committed.

## Task Overview

| ID | Task | Dependencies | Status |
|---|---|---|---|
| T01 | Project planning and documentation | None | DONE |
| T02 | React 19 and Vite setup | T01 | DONE |
| T03 | Local demo dataset | T02 | DONE |
| T04 | Vertical feed layout | T03 | DONE |
| T05 | Visibility-based video playback | T04 | DONE |
| T06 | Rapid scrolling and playback safety | T05 | DONE |
| T07 | Accessible playback controls | T06 | DONE |
| T08 | CSS animated ticker | T04 | TODO |
| T09 | Responsive layout and reduced motion | T07, T08 | TODO |
| T10 | Final verification and defense | T09 | TODO |

## T01 - Project Planning and Documentation

Objective:
Prepare the project documentation and development workflow
before implementing any application features.

Affected files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Acceptance criteria:
- Existing project rules are preserved.
- Tasks have clear objectives and acceptance criteria.
- The AI failure audit file is ready for future incidents.
- No unrelated files are included in the commit.

Edge cases:
- Existing documentation must not be overwritten.
- Unrelated Lab 4 files must not be staged.

Verification:
- Get-ChildItem -Name
- git status -sb
- git diff --cached --check

Proposed commit:
docs(ex1.1): prepare project rules and task plan

## T02 - React 19 and Vite Setup

Objective:
Create a working React 19 development environment.

Prerequisites:
- T01 completed.

Expected paths:
- package.json
- package-lock.json
- index.html
- vite.config.js
- eslint.config.js
- .gitignore
- src/
- Test configuration files, if needed.

Acceptance criteria:
- React and React DOM use version 19.
- The Vite development server starts successfully.
- A compatible testing environment is available.
- A basic smoke test passes.
- The production build succeeds.
- Existing documentation is preserved.

Edge cases:
- The current directory is not empty.
- Existing Git repository must not be reinitialized.
- Dependencies must be compatible.

Verification:
- npm ls react react-dom --depth=0
- npm run dev
- npm run test
- npm run lint
- npm run build

Proposed commit:
chore(ex1.1): initialize React 19 and Vite

## T03 - Local Demo Dataset

Objective:
Prepare a small local dataset for the video feed.

Prerequisites:
- T02 completed.

Expected paths:
- src/data/reels.js
- public/videos/
- Relevant dataset tests.

Acceptance criteria:
- Each reel has a stable and unique ID.
- Video sources refer to available local media.
- Each reel has suitable display text.
- Demo content is clearly identified as sample data.
- Media usage and licensing are appropriate.

Edge cases:
- Duplicate reel IDs.
- Missing video files.
- Empty dataset.

Verification:
- Run dataset tests.
- Check local video paths in the browser.

Proposed commit:
feat(ex1.1): add local demo reel dataset

## T04 - Vertical Feed Layout

Objective:
Display the demo videos in a full-height vertical feed.

Prerequisites:
- T03 completed.

Expected paths:
- src/App.jsx
- src/components/ReelFeed.jsx
- src/components/ReelCard.jsx
- src/styles/Reels.css
- Relevant component tests.

Acceptance criteria:
- The feed uses height: 100dvh.
- The feed supports native vertical scrolling.
- CSS scroll-snap-type is set to y mandatory.
- Each reel uses scroll-snap-align: start.
- Videos fill their containers using object-fit: cover.
- The layout does not introduce horizontal scrolling.

Edge cases:
- Different video aspect ratios.
- Empty dataset.
- Small viewport sizes.

Verification:
- Run component tests.
- Check vertical scrolling and snapping in the browser.
- Resize the browser viewport.

Proposed commit:
feat(ex1.1): build vertical scroll snap feed

## T05 - Visibility-based Video Playback

Objective:
Automatically play or pause videos according to their
visibility inside the feed.

Prerequisites:
- T04 completed.

Expected paths:
- src/components/ReelCard.jsx
- src/components/ReelFeed.jsx
- Relevant playback tests.

Acceptance criteria:
- IntersectionObserver uses a threshold of 0.75.
- The feed is used as the observer root when appropriate.
- Playback requires isIntersecting to be true and
  intersectionRatio to be at least 0.75.
- Inactive videos are paused.
- Videos use muted and playsInline autoplay defaults.
- The observer is disconnected when the component unmounts.

Edge cases:
- Intersection ratio below 0.75.
- Intersection ratio equal to 0.75.
- Intersection ratio above 0.75.
- Component unmounting.
- React Strict Mode cleanup.

Verification:
- Mock IntersectionObserver and media methods.
- Run playback and cleanup tests.
- Check automatic playback in the browser.

Proposed commit:
feat(ex1.1): control playback with IntersectionObserver

## T06 - Rapid Scrolling and Playback Safety

Objective:
Prevent playback errors and inactive videos from continuing
to play during rapid scrolling.

Prerequisites:
- T05 completed.

Expected paths:
- src/components/ReelCard.jsx
- Relevant playback tests.

Acceptance criteria:
- Rejected video.play() promises are handled.
- Outdated playback requests cannot resume inactive videos.
- Rapid visibility changes do not leave videos playing
  outside the active viewing area.
- Pending playback is cleaned up on unmount.
- Observer instances are not recreated unnecessarily.

Edge cases:
- Rejected autoplay requests.
- Pending play requests during rapid scrolling.
- Repeated visibility changes.
- Unmounting during a pending play request.

Verification:
- Run asynchronous playback tests.
- Scroll rapidly between reels.
- Check the browser console.
- Verify that inactive videos remain paused.

Proposed commit:
fix(ex1.1): prevent stale and offscreen video playback

## T07 - Accessible Playback Controls

Objective:
Provide simple and accessible manual playback controls.

Prerequisites:
- T06 completed.

Expected paths:
- src/components/ReelCard.jsx
- src/styles/Reels.css
- Relevant accessibility and playback tests.

Acceptance criteria:
- Playback controls use semantic button elements.
- Controls have meaningful accessible names.
- Toggle buttons use accurate aria-pressed values.
- Playback state follows actual media events.
- Keyboard interaction works.
- Keyboard focus is clearly visible.
- Manual pause behavior is documented.

Edge cases:
- Manual pause followed by automatic playback.
- Rejected manual play requests.
- Keyboard-only interaction.
- Playback ending naturally.

Verification:
- Run playback control tests.
- Test controls using Tab, Enter and Space.
- Check accessibility attributes in browser DevTools.

Proposed commit:
feat(ex1.1): add accessible playback controls

Manual playback behavior:
- Manual pause is respected while the reel remains active.
- Leaving the active viewing area resets manual pause.
- Returning to the active viewing area allows autoplay again.
- Inactive reels cannot be manually played.
- Playback controls follow media events instead of optimistic
  playback state updates.

## T08 - CSS Animated Ticker

Objective:
Replace legacy ticker dependencies with native CSS animation.

Prerequisites:
- T04 completed.

Expected paths:
- src/components/ReelTicker.jsx
- src/components/ReelCard.jsx
- src/styles/Reels.css
- Relevant ticker tests.

Acceptance criteria:
- The ticker uses native CSS @keyframes.
- Animation uses translate3d().
- The ticker does not depend on react-ticker.
- No MUI v4 dependency is introduced.
- Ticker text remains readable.

Edge cases:
- Long ticker text.
- Short ticker text.
- Narrow viewport sizes.

Verification:
- Run relevant component tests.
- Check ticker animation in the browser.
- Inspect the CSS animation properties.

Proposed commit:
feat(ex1.1): implement native CSS ticker

## T09 - Responsive Layout and Reduced Motion

Objective:
Improve layout stability, responsiveness and motion accessibility.

Prerequisites:
- T07 and T08 completed.

Expected paths:
- src/styles/Reels.css
- Relevant components and tests.

Acceptance criteria:
- The feed works on desktop and mobile viewport sizes.
- Controls remain visible and usable.
- Interactive touch targets are at least 44 by 44 CSS pixels.
- The layout avoids unnecessary shifts.
- prefers-reduced-motion: reduce disables ticker animation.
- A static ticker presentation remains readable.

Edge cases:
- Narrow mobile viewports.
- Different video aspect ratios.
- Reduced-motion preference.
- Long overlay text.

Verification:
- Run relevant tests.
- Use responsive mode in browser DevTools.
- Emulate prefers-reduced-motion.
- Check keyboard focus and control visibility.

Proposed commit:
style(ex1.1): improve responsive layout and reduced motion

## T10 - Final Verification and Defense

Objective:
Verify all requirements and prepare for the live defense.

Prerequisites:
- T09 completed.
- All previous tasks completed.

Expected paths:
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, if actual incidents occurred.
- README.md
- Relevant test or source files if fixes are required.

Acceptance criteria:
- All relevant automated tests pass.
- Lint and production build succeed.
- Vertical scrolling and snapping work correctly.
- Visibility-based playback works correctly.
- Rapid scrolling does not leave inactive videos playing.
- Playback controls are keyboard accessible.
- Reduced-motion behavior works correctly.
- Observer cleanup is verified.
- Actual AI failures have been reviewed and documented.
- The Git history reflects the completed tasks.
- The implementation can be explained during a live defense.

Verification:
- npm run test
- npm run lint
- npm run build
- Complete manual browser checks.
- git log --oneline
- git status -sb

Proposed commit:
docs(ex1.1): finalize verification and defense notes

## Scope Exclusions

The following features are outside this exercise:

- Exercise 1.2
- Express backend
- MongoDB
- Atomic endorsement API
- Firebase
- Real-time chat
- WebMCP

## Planning Notes

The application paths and test commands are proposed until
the React project and testing environment are initialized.

Update this plan if the actual project structure requires
different supporting files or commands.

Do not claim measured 60fps performance, successful tests
or verified fixes without actual verification.
