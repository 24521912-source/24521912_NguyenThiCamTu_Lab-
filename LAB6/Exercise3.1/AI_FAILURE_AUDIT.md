# AI Failure Audit — Lab 6, Exercise 3.1

## 1. 2026-12-14 — T04 — Uncontrolled input reset desynchronized from user-event

- **Original prompt/context:** Claude Code was asked to follow `TASK_DECOMPOSITION.md` and implement T02 (React task tracker) and T04 (Vitest unit and component tests). The generated `App.tsx` read the title with `new FormData(form)` and cleared the uncontrolled input with `form.reset()` after a successful submit. The generated component tests added two tasks in sequence with `@testing-library/user-event`.
- **Exact faulty output and observed error:**

  ```tsx
  const title = String(new FormData(form).get('title') ?? '');
  // ...
  setTasks((current) => addTask(current, title, crypto.randomUUID()));
  form.reset();
  ```

  `npm run test` failed 2 of 14 tests (`rejects a duplicate task`, `completes and removes tasks`) with `Unable to find an accessible element with the role "alert"`. The DOM showed a task named `Read chapter 3read chapter 3`. A diagnostic probe showed `input.value` was `""` after the reset, but typing `x` afterwards produced `"abcx"`.
- **Architectural root cause:** `user-event` tracks the input's UI value through the `value` property setter. `form.reset()` restores the default value without going through that setter, so the tracker kept the stale text and appended new keystrokes to it. The generated code mixed an uncontrolled DOM reset with a React-managed component and the generated tests assumed the two stayed in sync. The first test passed only because it never typed a second time, so the defect was invisible until a multi-step interaction ran.
- **Manual correction and why it works:** `App.tsx` now uses a controlled input (`value={title}`, `onChange` updates state) and clears it with `setTitle('')`. React writes the value through the property setter, so the DOM, React state and the user-event tracker all agree. The test assertions were not weakened.
- **Verification commands and actual results:** `npm run test` → 2 files, 14 tests passed. `npm run typecheck` and `npm run lint` → exit code 0. Real-browser behavior is additionally covered by the Playwright flow in T05.
- **Remediation commit:** `test(lab6-ex31): add unit and regression verification` (hash recorded in the final documentation task).
- **Classification:** Genuine AI generation failure (implementation and test pair inconsistent), triggered in the jsdom/user-event test environment.
