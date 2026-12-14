# Lab 5 Exercise 3.2: Human-in-the-Loop Consent, llms.txt & React 19

A React 19 page that exposes a state-mutating `sendSupportMessage` WebMCP tool. Every send, from the form or from an AI agent, needs explicit human approval in the page. Approved messages go to a labelled local mock adapter, not to a server.

## Run

```powershell
npm install
npm run dev       # http://localhost:5173 and http://localhost:5173/llms.txt
npm test          # Vitest (watch); use npx vitest run for a single run
npm run lint
npm run build
npm run preview   # serves dist/, including /llms.txt
```

## Flow

```
form or agent -> validate input -> one-at-a-time guard -> page confirmation dialog
              -> { approved: true, requestId } for this exact request? -> mock transport
              -> otherwise cancelled, nothing sent
```

## Structure

| Path | Purpose |
|---|---|
| `src/tools/supportMessageSchema.js` | Input contract: JSON Schema for agents plus runtime validation |
| `src/tools/sendSupportMessage.js` | Consent-gated executor (validate, guard, consent, transport) |
| `src/services/messageService.js` | Local demo adapter (mock), in memory for this tab only |
| `src/webmcp/supportMessageTool.js` | WebMCP tool definition and feature detection |
| `src/hooks/useSupportMessageTool.js` | Registers and unregisters the tool with the React lifecycle |
| `src/hooks/useConsentRequest.js` | Turns the dialog into a `requestConsent` function |
| `src/components/ConsentDialog.jsx` | Accessible in-page confirmation dialog |
| `public/llms.txt` | Agent discovery and policy document |
| `src/test/mockModelContext.js` | Test-only mock of `document.modelContext` |

## Input contract

- `roomId`: string, 1-64 characters, `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`.
- `message`: string, 1-2000 characters after trimming.
- No other fields; identity and role are never accepted from arguments.

These limits match the Exercise 2.2 Message model.

## WebMCP API used vs. the lecture examples

| Lecture / Sprint 3 example | Used here | Reason |
|---|---|---|
| `navigator.modelContext` | `document.modelContext` | API verified natively in Exercise 3.1 (WebMCP draft, 29 November 2026) |
| `unregisterTool` | Abort the `signal` passed to `registerTool` | Cleanup contract of the draft |
| `navigator.modelContext.requestUserInteraction` / `client.requestUserInteraction` | Page dialog; wrapped in `client.requestUserInteraction` only if the client provides it | The current draft defines no `requestUserInteraction` |
| `messageContent`, `authorTag` (Sprint 3) | `roomId`, `message` | Exercise 3.2 example; `authorTag` would let the caller choose identity |
| Top-level hints | `annotations: { readOnlyHint: false, consequentialHint: true }` | Draft annotation names |

## Styling

CSS Modules (built into Vite) plus `src/index.css` for tokens, focus outline and reduced motion. Icons come from `lucide-react`. `styled-components` and `phosphor-react` are not used.

## Transport decision

The Exercise 2.2 API needs a Firebase ID token and its server does not enable CORS, so calling it from this page would require adding Firebase sign-in and changing Exercise 2.2. A labelled local mock adapter is used instead.

## Verification

- `npx vitest run`: 6 files, 87 tests passed (2026-12-01).
- `npm run lint`: no errors. `npm run build`: succeeded, `dist/llms.txt` present.
- Manual browser check (Chrome, 2026-12-01): the fallback status without WebMCP, the approved path and the simulated failure path behaved as described above.
- Pending manual checks: native WebMCP in Chrome with `chrome://flags/#enable-webmcp-testing`, `/llms.txt` in dev and preview, and keyboard and responsive checks in a real browser.

### Native check in Chrome (when the flag is enabled)

```js
const [tool] = await document.modelContext.getTools();
await document.modelContext.executeTool(tool, { roomId: 'support', message: 'Test from agent' });
```

The page dialog opens. Approve returns `status: "sent"`; Cancel returns `status: "cancelled"` and nothing is stored.

## Limitations

- Mock transport only: no persistence, no delivery to other users, no server.
- No sign-in or server-side authorization. Consent is not authorization.
- No enforced rate limit; only one request at a time.
- llms.txt documents policy but does not enforce it.
- Mock and jsdom tests do not prove native WebMCP support or real delivery.
- Prompt-injection protection is limited to keeping the consent gate in code and rendering text safely.
