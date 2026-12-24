# Web-Dev MCP Server and QA Agent

Lab 6, Homework 2. A local MCP server gives an AI agent three web-development tools, and a bounded agent uses them to find problems in a project. The agent can request an accessibility fix, but only a human at the terminal can approve the exact diff before a file changes.

| Tool | Access | Purpose |
|---|---|---|
| `scan_env_secrets` | read-only | Finds hardcoded credentials, exposed tokens and `.env` files that Git tracks or does not ignore. |
| `audit_wcag_route` | read-only | Opens a local page in headless Chromium and checks button names, control labels and heading order. |
| `propose_a11y_patch` | mutating | Adds an `aria-label` to one unnamed button or form control, after human approval. |

## Quick start

Requirements: Node.js 22.18 or newer, npm and Git.

```bash
npm ci
npx playwright install chromium
npm run demo
```

The demo serves a temporary copy of a faulty page and uses a scripted model, so it needs no API key and never edits a tracked file. It finds four violations and asks about three patches. For each one it shows the diff and waits:

```text
=== Review required: propose_a11y_patch ===
Target:          index.html
Source revision: <sha256 of the current file>
Diff hash:       <sha256 of the diff>

--- a/index.html
+++ b/index.html
...
Type "approve 1a2b3c4d" to apply this patch. Anything else denies it:
```

- To approve, type the phrase exactly as shown. It contains the start of the diff hash.
- To deny, press Enter or type anything else. End of input, a five-minute timeout and a non-interactive session also deny.

The fourth violation, a skipped heading level, has no automatic fix. A run with every patch approved therefore ends with `applied-remaining-defects`.

## Use it on your own page

Start your dev server, then run:

```bash
npm run agent -- --url http://127.0.0.1:5173/ --root ../my-app --source src/App.tsx
```

`--url` must be a loopback address. `--source` is the file that renders the page, relative to `--root`. The command needs a live model: copy `.env.example` to `.env` and set `GEMINI_API_KEY` and `GEMINI_MODEL`. Add `--scripted` to run without a model provider.

| Result | Meaning |
|---|---|
| `no-change` | No patch was requested, or no requested patch could be previewed. |
| `approval-denied` | The human denied every reviewed patch. |
| `applied-verified` | A patch was applied and the new audit found no violations. |
| `applied-remaining-defects` | The patched defect is gone, but the page has other violations. |
| `verification-failed` | A patch was applied, but the new audit failed or still shows the defect. |
| `step-limit` | The run used its steps before any patch was applied. |
| `incomplete` | The model failed, or a time limit or interruption stopped the run before any patch was applied. |

## Architecture

```text
Human operator
     |  reviews the diff in the terminal
CLI and approval host ---- grant key, shared only with the server process
     |
ToolLoopAgent (at most 15 steps)
     |
MCP client == STDIO ==> MCP server
                          |- scan_env_secrets ----> project files, Git status
                          |- audit_wcag_route ----> origin gate -> headless Chromium
                          '- propose_a11y_patch --> grant check -> one source file
```

| Path | Content |
|---|---|
| `src/index.ts`, `src/mcp/` | Server entry point, tool registration, Zod schemas, client |
| `src/tools/`, `src/scanner/`, `src/a11y/` | The three tools and their helpers |
| `src/security/` | Path confinement, origin allowlist, approval grants |
| `src/agent/` | Agent, shared step budget, provider, scripted model |
| `src/host/` | Approval host, terminal prompt, CLI, demo |

### How an approval works

1. The model calls `propose_a11y_patch` with a file, a rule, an element id and a name. It never sends a diff.
2. `toolApproval: { propose_a11y_patch: 'user-approval' }` pauses the agent.
3. The host builds the diff from the current source and shows it to the human.
4. After an approval, the host signs a grant with HMAC-SHA256. The grant is bound to the path, the diff hash, the source hash and the session. It expires after 60 seconds and works once.
5. The host sends the grant in the MCP request `_meta`. It is not a tool argument, so the model cannot see or supply it.
6. The server verifies the grant, rebuilds the diff, compares the hashes and only then replaces the file.
7. The host audits the live page again and reports what it finds.

A client that calls the tool directly has no valid grant, so the server refuses the call. A server started without a grant key refuses every patch.

### The 15-step limit

The agent uses `stopWhen: isStepCount(15)`. That predicate counts one `generate()` call, and an approval starts a new call, so a shared budget also counts the steps of the complete run. Each re-audit after a patch uses one step. A patch is refused without asking the human when fewer than two steps are left.

### Security boundaries

- **Files:** all paths stay inside the project root. Traversal, absolute paths and links that leave the root are rejected. Patches are limited to `.html`, `.jsx` and `.tsx` files outside hidden, dependency and build folders.
- **Secrets:** findings contain a name and a length, never any part of the value. The contents of `.env` files are not read.
- **Network:** all browser traffic passes through a loopback proxy that accepts only the allowed origin. This covers redirects, which Playwright route handlers do not intercept.
- **Protocol:** stdout carries only JSON-RPC. Logs go to stderr.
- **Environment:** the server process does not receive the model provider key.

## Use the server with another MCP client

Set `QA_PROJECT_ROOT` to the project folder and `QA_ALLOWED_ORIGINS` to a comma-separated list of loopback origins, then start `node src/index.ts`. The two read-only tools work. Patching stays disabled, because no approval host started the server.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Results on 2026-12-24, Windows 11, Node.js 24.14.0:

| Check | Result |
|---|---|
| Typecheck, lint, build | Passed |
| Vitest | 105 passed, 1 skipped |
| Playwright end-to-end | 3 passed |
| Live model (`npm run smoke:provider`) | Passed on 2026-12-24 with `gemini-3.5-flash-lite`: 3 steps, both read-only tools used, the requested patch denied. `gemini-3.8-flash` timed out in one run. |
| GitHub Actions | Not verified: the workflow has not run yet |

The automated tests use the real MCP server, real Chromium and real files in temporary folders. The model is scripted and the test code plays the reviewer. The skipped test needs file symlinks, which Windows allows only with admin rights or Developer Mode.

Two early full Vitest runs also had 4 and 3 failures. The recorded error was a server connection that closed during the MCP discovery probe. The cause was not found, and the next 12 full runs passed.

## Lecture API and installed SDK

| Lecture | Used here |
|---|---|
| `@modelcontextprotocol/server` v2, `server.registerTool` | Same, version 2.6.0 |
| MCP 2026-07-28 | Same. The client pins this revision, because the SDK default is the 2025 handshake. |
| `page.accessibility.snapshot()` | Removed from Playwright. `locator.ariaSnapshot()` reads the role, name and level from the same accessibility tree. |
| `stopWhen: isStepCount(15)`, `toolApproval` | Same, `ai` 7.1.20 |

References: [MCP specification](https://modelcontextprotocol.io/specification), [Playwright ARIA snapshots](https://playwright.dev/docs/aria-snapshots), [AI SDK](https://ai-sdk.dev/docs).

## Limitations

- The audit covers three rules on the loaded page. It is not a WCAG 2.2 AA certification.
- The secret scan is heuristic. It can miss credentials and can flag harmless text, such as a URL with a test password. A clean result does not prove that no secret exists.
- A patch needs an element with a unique, static `id`. Heading order is reported but not fixed.
- Any program that runs as the same operating-system user can read the server's environment or edit the files directly. The approval gate protects against the model and against MCP clients, not against local malware.

## Defense checklist

| Topic | Where to look |
|---|---|
| Protocol and stdout isolation | `src/index.ts`, `tests/mcp/transport.test.ts` |
| Schemas and tool permissions | `src/mcp/contracts.ts`, `tests/mcp/tools.integration.test.ts` |
| Accessibility tree evidence | `src/a11y/browserAudit.ts`, `tests/a11y/auditWcagRoute.test.ts` |
| Redirect and network policy | `src/security/allowedOrigins.ts`, `tests/security/regression.test.ts` |
| Exact patch approval, replay and stale source | `src/security/approvalGrant.ts`, `tests/security/patchApproval.test.ts` |
| 15-step limit across approvals | `src/agent/stepBudget.ts`, `tests/agent/stepBudget.test.ts` |
| Complete workflow | `tests/e2e/qaWorkflow.spec.ts` |
