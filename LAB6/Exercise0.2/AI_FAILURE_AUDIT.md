
# AI Failure Audit — Lab 6, Exercise 0.2

## 2026-12-14 — T02 — Missing favicon caused a browser console error

### 1. Prompt issued

"Read Claude.md and TASK_DECOMPOSITION.md in Exercise 0.2 and follow them." (original prompt in Vietnamese). While executing T02, the AI coding agent generated `index.html` for the new Vite application.

### 2. Faulty AI output

The generated `<head>` declared no icon:

```html
<meta name="description" content="A small social feed demonstrating native FormData and Pusher delta sync." />
<title>Social Feed Demo</title>
```

Observed error: the Playwright test `mounts the application without console errors` failed with `"Failed to load resource: the server responded with a status of 404 (Not Found)"`.

### 3. Architectural root cause

The agent assumed that a minimal scaffold produces a clean browser console. Browsers always request `/favicon.ico`; the project has no `public/` directory, so the Vite dev server answered 404 and Chrome logged a console error. The missing asset was outside the React tree, so unit tests could not detect it; only the real-browser check did.

### 4. Verified correction

The AI agent added `<link rel="icon" href="data:," />` to `index.html`, which declares an empty inline icon so the browser makes no `/favicon.ico` request. The test assertion was not weakened and still requires zero console errors. Re-running `npm run test:e2e` gave 1 passed. I reviewed the diagnosis and approved recording this entry.

- Remediation commit: d120c85

## 2026-12-14 — T05 — Component tests assumed jsdom FormData reads uploaded files

### 1. Prompt issued

Continuation of "Read Claude.md and TASK_DECOMPOSITION.md in Exercise 0.2 and follow them", with the instruction to continue to the end without further questions. During T05 the AI coding agent wrote `tests/PostComposer.test.tsx` for the native FormData form.

### 2. Faulty AI output

The tests selected a file with `await user.upload(media, image())` and expected the component's `new FormData(form)` to contain it. All four component tests failed, for example:

```text
AssertionError: expected "vi.fn()" to be called once, but got 0 times
```

A diagnostic test showed that `formData.get('media')` was a `File` with `size: 0` and `type: "application/octet-stream"`, so validation returned `{ media: "Choose an image to upload." }`. The same flow passed in real Chrome (`tests/e2e/submit.spec.ts`).

### 3. Architectural root cause

The agent assumed that jsdom builds `FormData` from a form exactly as a browser does. user-event's `upload()` only overrides the `files` property of the input element, while jsdom's `FormData(form)` constructor reads its internal file list, which tests cannot populate. The production component was correct; the test environment did not model the browser behaviour that the tests relied on.

### 4. Verified correction

The AI agent added a documented test-only shim in `tests/setup.ts`. It subclasses `FormData` so that file entries of a form are rebuilt from `input.files`, including the empty `File` that browsers send for an empty file input. The production code still uses the native `new FormData(form)` unchanged, and no assertion was weakened. Results after the fix: `npm test` 44/44 passed, `npm run test:e2e` 2/2 passed (real multipart request with a `boundary`), and `npm run typecheck`, `npm run lint` and `npm run build` passed.

- Remediation commit: 3c59e7c
