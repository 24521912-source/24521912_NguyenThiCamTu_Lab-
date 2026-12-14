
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
