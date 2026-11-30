# Lab 5 — Exercise 3.1: Exposing React Tools via WebMCP

A React 19 application that exposes a read-only `searchEvidenceClips` tool to browser agents through the WebMCP API (`document.modelContext`). The same search is also available through a manual search interface, which keeps working when WebMCP is not available.

All clips are fictional demonstration data and are not evidence about real people.

## Tech Stack

- React 19, Vite 7, JavaScript
- WebMCP (`document.modelContext.registerTool`)
- Vitest 4, React Testing Library, user-event, jsdom
- ESLint 9

## Getting Started

```powershell
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest in watch mode (use: npx vitest run for a single run)
npm run lint
npm run build
```

## Project Structure

| Path | Purpose |
|---|---|
| `src/data/evidenceClips.js` | Fictional, deeply frozen clip dataset |
| `src/services/queryClips.js` | Read-only search: trimmed, case-insensitive partial match on `player` |
| `src/mcp/evidenceTool.js` | WebMCP tool definition: name, description, `inputSchema`, `annotations`, `execute` |
| `src/hooks/useEvidenceMcp.js` | Feature detection plus registration and cleanup in `useEffect` |
| `src/App.jsx` | Manual search UI and WebMCP status |
| `src/test/mockModelContext.js` | **Test-only** mock of `document.modelContext` |

## Tool Contract — `searchEvidenceClips`

- **Input:** `{ player: string }`, required, 1–64 characters after trimming, no extra properties.
- **Success result:** `{ player, count, clips, notice }`. `clips` contains plain copies of the matching records.
- **Invalid input:** `{ error: string }` is returned instead of throwing, because Chrome does not forward thrown messages to the agent.
- **Annotations:** `{ readOnlyHint: true }`.
- **Read-only enforcement:** the hint is not a security boundary. The dataset is deeply frozen, `queryClips` returns copies, and `execute` performs no writes.

## WebMCP API Used vs. the Lecture Example

The lecture example (PDF page 15) used an older API shape. The implementation follows the current documentation (checked 2026-11-30):

| Lecture example | Implemented |
|---|---|
| `navigator.modelContext` | `document.modelContext` (`navigator.modelContext` was deprecated in Chromium 150) |
| `parameters` | `inputSchema` |
| Top-level `readOnlyHint` | `annotations: { readOnlyHint: true }` |
| `unregisterTool(name)` | Abort the `AbortSignal` passed to `registerTool(tool, { signal })` |

Sources:

- W3C WebML CG, *WebMCP*, Draft Community Group Report, 29 November 2026: https://webmachinelearning.github.io/webmcp/
- Chrome for Developers, *Agentic JavaScript Tools*: https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/agentic-javascript-tools

## Browser Verification

### Native browser (recorded 2026-11-30)

**Environment:**

- Installed browsers: Google Chrome 158.0.8127.38 and Microsoft Edge 158.0.4370.45 (Edge not tested).
- Chrome was launched headless with a temporary, isolated profile.
- The page was the Vite dev server on `http://localhost` (a secure context, with React Strict Mode on).
- The page was inspected through the Chrome DevTools Protocol.

| Check | Chrome 158, no flag | Chrome 158, `enable-webmcp-testing` enabled |
|---|---|---|
| `'modelContext' in document` | `false` | `true` |
| `'modelContext' in navigator` | `false` | `false` |
| `registerTool` / `getTools` / `executeTool` | undefined | functions |
| UI status | Not available | Registered |
| `getTools()` | — | `searchEvidenceClips` with the expected `inputSchema` and `readOnlyHint: true` |
| `executeTool(tool, { player: 'nova' })` | — | JSON string with `count: 3` (clip-001, clip-002, clip-003) |
| `executeTool(tool, { player: '   ' })` | — | `{"error":"The \"player\" field must not be empty."}` |
| Second `registerTool` with the same name | — | Rejected with `InvalidStateError`; the original tool remained |
| Abort the signal of a temporary probe tool | — | Probe tool removed from `getTools()`; `searchEvidenceClips` remained |

Interpretation:

- Without the flag, Chrome 158 does not expose WebMCP on localhost. The app falls back correctly to manual search.
- With the flag, the tool is natively registered, discoverable and executable.
- In development, Strict Mode runs setup → cleanup → setup. Native Chrome rejects duplicate names, so the final "Registered" status shows that the first registration was removed when its signal was aborted.

### How to reproduce in your own Chrome

1. Open `chrome://flags/#enable-webmcp-testing`, set it to **Enabled**, and relaunch Chrome.
2. Run `npm run dev` and open `http://localhost:5173`. The status should read **Registered**.
3. In the DevTools Console, run:

   ```js
   const [tool] = await document.modelContext.getTools();
   tool.name; // "searchEvidenceClips"
   await document.modelContext.executeTool(tool, { player: 'nova' });
   ```

### Limitations

- WebMCP is experimental. It is not exposed in Chrome 158 without the testing flag or an Origin Trial token, and no Origin Trial token was used.
- The native checks called the tool from the page itself through `getTools()` and `executeTool()`. An external browser agent or extension was not used.
- The `navigator.modelContext` API used in the lecture is not supported and was not implemented.

## Final Verification (2026-11-30)

| Command | Result |
|---|---|
| `npx vitest run` | 6 test files, 80 tests passed |
| `npm run lint` | No errors or warnings |
| `npm run build` | Production build succeeded |

| Test file | Focus |
|---|---|
| `src/data/evidenceClips.test.js` | Unique IDs, field types, fictional labels, deep freeze, serializability |
| `src/services/queryClips.test.js` | Exact, partial, trimmed and case-insensitive search; empty, invalid and unknown input; no mutation |
| `src/mcp/evidenceTool.test.js` | Tool name, schema, annotations, runtime validation, `{ error }` results, abort handling |
| `src/hooks/useEvidenceMcp.test.jsx` | Feature detection, registration with `AbortSignal`, cleanup on unmount, failure states |
| `src/hooks/useEvidenceMcp.lifecycle.test.jsx` | No registration during render, Strict Mode, repeated mounts, duplicate safety, stale registrations |
| `src/App.test.jsx` | Manual search, keyboard use, feedback messages, WebMCP status display |

The lifecycle tests were checked by temporarily injecting bugs (missing `abort()` cleanup, missing stale-result guards) and confirming that tests fail.

### Mock-based tests (not native evidence)

The Vitest suites for the hook, lifecycle and UI use `src/test/mockModelContext.js`, which models the registry behavior from the draft specification. These tests check the React logic (Strict Mode, cleanup, duplicate safety, error states). They do not prove native browser support; native support is recorded only in the table above.
