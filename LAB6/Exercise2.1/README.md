# MCP Audit Server — Lab 6, Exercise 2.1

A small, standalone TypeScript **Model Context Protocol** server for developer-facing AI agents.
It is built on the split v2 SDK (`@modelcontextprotocol/server`) with `zod/v4` schemas. It
exposes two read-only audit tools that were taken from the Sprint 3 examples:

| Tool | Purpose |
| --- | --- |
| `check_env_leaks` | Finds hardcoded secrets, obsolete Heroku URLs and `.env` files that are not gitignored. |
| `audit_wcag_buttons` | Finds clickable non-semantic JSX elements and buttons that have no accessible name. |

## Versions (verified against the npm registry on 2026-12-14)

| Package | Version | Note |
| --- | --- | --- |
| `@modelcontextprotocol/server` | 2.5.0 | v2 stable line, implements MCP spec 2026-07-28 |
| `@modelcontextprotocol/client` | 2.5.0 | dev only, used by the protocol tests |
| `zod` | 4.6.7 | imported as `zod/v4`, as the SDK docs show |
| `typescript` | 6.0.3 (pinned `~6.0.3`) | TS 7 has no stable JS compiler API, and `typescript-eslint` needs `<6.1.0` |
| Node.js | 24 | runs `src/*.ts` directly through native type stripping |

The legacy v1 package `@modelcontextprotocol/sdk` is not used.

## Setup and scripts

```powershell
npm ci
npm run lint        # ESLint + typescript-eslint
npm run typecheck   # tsc --noEmit (strict, src + tests)
npm test            # Vitest: unit + real stdio protocol tests
npm run build       # emits dist/ (not committed)
npm start           # node src/index.ts, serves on stdio
```

The audit root comes from `MCP_AUDIT_ROOT`. If it is unset, the server audits the bundled
synthetic fixture `fixtures/sample-app`. Point it only at a project you are allowed to audit:

```powershell
$env:MCP_AUDIT_ROOT = 'D:\path\to\approved\project'; npm start
```

### Registering the server with an MCP host

```json
{
  "mcpServers": {
    "mcp-audit-server": {
      "command": "node",
      "args": ["D:/UIT-3.1/MSIS207/LAB/MSIS207_Practice/LAB6/Exercise2.1/dist/index.js"],
      "env": { "MCP_AUDIT_ROOT": "D:/path/to/approved/project" }
    }
  }
}
```

To inspect the server interactively, run `npm run build`, then
`npx @modelcontextprotocol/inspector node dist/index.js`.

## Tool schemas

Each tool is registered explicitly with
`server.registerTool(name, { title, description, inputSchema, outputSchema, annotations }, handler)`
in `src/server.ts`. Both tools share one input schema. The SDK turns it into this JSON Schema,
which is the actual `tools/list` output:

```json
{
  "type": "object",
  "properties": {
    "path": { "type": "string", "minLength": 1, "maxLength": 260, "default": ".",
              "description": "Folder or file to audit, relative to the configured audit root. Absolute paths and \"..\" are rejected." },
    "maxFiles": { "type": "integer", "minimum": 1, "maximum": 500,
                  "description": "Maximum number of files to inspect (default and cap: 500)." }
  }
}
```

The output schemas are Zod v4 objects. They are exported as `envLeakReportSchema` from
`src/envLeaks.ts` and `wcagReportSchema` from `src/wcagButtons.ts`.

- `check_env_leaks` returns `{ scannedPath, scannedFiles, findings[{ file, line, column, ruleId }],
  envFiles[{ file, gitignored }], skippedSymlinks, skippedOversized, truncated, clean }`.
  The rule IDs are `aws-access-key-id`, `stripe-secret-key`, `google-api-key`,
  `private-key-block`, `hardcoded-credential` and `obsolete-heroku-url`.
- `audit_wcag_buttons` returns `{ scannedPath, scannedFiles, findings[{ file, line, column, element,
  ruleId, wcag }], skippedSymlinks, skippedOversized, truncated, clean, note }`.
  - `clickable-non-semantic` (WCAG 2.1.1): an `onClick` on an intrinsic element that is not
    interactive. It is accepted only as a full widget with `role`, `tabIndex` and a key handler.
  - `button-missing-accessible-name` (WCAG 4.1.2): a `<button>` with no text, no expression
    child, no `aria-label`, `aria-labelledby` or `title`, no named descendant and no `img[alt]`.
    Children marked `aria-hidden="true"` do not count. A button with spread props is skipped
    because its name cannot be known statically.

Both tools have the annotations `readOnlyHint: true`, `destructiveHint: false` and
`openWorldHint: false`.

## Sample MCP client calls

These outputs come from the real SDK client, which spawns `src/index.ts` and audits the bundled
fixture:

```ts
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const client = new Client({ name: 'readme-sample', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ['src/index.ts'] }));
await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: 'src/components/IconButton.tsx' } });
```

The successful result carries `structuredContent`, which is validated by the SDK against the
output schema. The same JSON is also sent as a `text` content block:

```json
{
  "scannedPath": "src/components/IconButton.tsx",
  "scannedFiles": 1,
  "findings": [
    { "file": "src/components/IconButton.tsx", "line": 5, "column": 7, "element": "button",
      "ruleId": "button-missing-accessible-name", "wcag": "4.1.2" },
    { "file": "src/components/IconButton.tsx", "line": 8, "column": 7, "element": "button",
      "ruleId": "button-missing-accessible-name", "wcag": "4.1.2" }
  ],
  "skippedSymlinks": 0, "skippedOversized": 0, "truncated": false, "clean": false,
  "note": "Static JSX heuristic for two button rules; it is not a complete WCAG audit and cannot see runtime DOM, CSS or computed names."
}
```

`check_env_leaks` with `{ "path": "src" }` returns redacted findings only:

```json
{ "scannedPath": "src", "scannedFiles": 5, "envFiles": [], "clean": false, "truncated": false,
  "skippedSymlinks": 0, "skippedOversized": 0,
  "findings": [
    { "file": "src/config.ts", "line": 2, "column": 32, "ruleId": "aws-access-key-id" },
    { "file": "src/config.ts", "line": 3, "column": 27, "ruleId": "stripe-secret-key" },
    { "file": "src/config.ts", "line": 5, "column": 3, "ruleId": "hardcoded-credential" },
    { "file": "src/config.ts", "line": 6, "column": 13, "ruleId": "obsolete-heroku-url" } ] }
```

The following cases return a recoverable tool error, and the server keeps running.

`{ "path": "../.." }` returns:

```json
{ "content": [{ "type": "text", "text": "check_env_leaks failed: Path traversal (\"..\") is not allowed." }], "isError": true }
```

Arguments that fail validation, such as `{ "maxFiles": 0 }`, are rejected by the SDK before the
handler runs. The result is `isError: true` with the text `Input validation error: ...`.

An unknown tool is a **protocol** error, not a tool error:

```json
{ "jsonrpc": "2.0", "id": 2, "error": { "code": -32602, "message": "Tool run_shell not found" } }
```

## Transport choice

- **stdio only.** `src/index.ts` creates one explicit `StdioServerTransport` and connects it
  once through the SDK's `serveStdio(factory, { transport })`. The same factory serves 2025-era
  clients (`initialize`) and 2026-07-28 clients (`server/discover`). The tests exercise both eras.
- **stdout is reserved** for newline-delimited JSON-RPC frames. Diagnostics use `console.error`
  and go to stderr only. ESLint `no-console` allows nothing except `console.error`. The logs
  contain counts and safe messages, never matched lines or values.
- **Shutdown:** on SIGINT or SIGTERM, `handle.close()` closes the server instance and the
  transport. On stdin EOF the transport closes itself, and the SDK aborts any in-flight request.
- **Streamable HTTP is not implemented** (marked CONDITIONAL in the task plan). Page 13 requires
  HTTP security only when HTTP is used, so the Origin and loopback criteria are untested. If HTTP
  is added, it must bind to `127.0.0.1`, check `Origin` against a strict local allowlist and
  return HTTP 403 for any other origin, and avoid wildcard CORS. A missing `Origin` (non-browser
  clients such as the CLI) would be allowed only on the loopback listener.

## Safety boundaries

- **Confinement** (`src/fsGuard.ts`): the root is canonicalized with `realpath` at startup.
  Request paths must be relative. The guard rejects NUL bytes, absolute paths (POSIX, Windows
  and drive-letter forms) and any `..` segment. The resolved target is canonicalized again, and
  if its real path escapes the root (for example through a symlink or junction), it is rejected.
- **Bounded, read-only walk:** the walk never follows symlinks and never enters `node_modules`,
  `dist`, `build`, `coverage`, `.git`, `.next`, `.turbo`, `.cache`, `out`, `playwright-report`
  or `test-results`. It stops at 500 files (or `maxFiles`), skips files over 256 KiB and stops
  below depth 8. When a count or depth limit stops the scan, `truncated: true` is set. The tools
  only call `realpath`, `lstat`, `readdir` and `readFile`. There is no write, exec or patch path.
- **Secret hygiene:** `.env*` files are reported only by name and gitignore status. Their
  contents are never read. Keys, certificates and other non-source extensions are never
  content-scanned. Findings return location and rule ID only.
- **Gitignore check:** this is a documented heuristic, not git itself. It reads `.gitignore`
  files from the root down to the env file's folder. It supports `*`, `**`, `?`, a leading `/`
  and `!`, and the last matching rule wins. Folder-only rules are ignored.
- **Fixtures:** all fixture credentials are fake (for example, AWS's documented example key ID).
  The tests copy the fixture into a temp folder and create the `.env` files there at runtime,
  so no environment file is committed.
- **Static heuristic:** `audit_wcag_buttons` parses JSX with the TypeScript compiler API. It is
  not a complete WCAG audit, because it cannot see the runtime DOM, CSS or computed names.

## Verification results (actual)

Run on 2026-12-14 with Node 24.14.0 on Windows 11:

| Check | Result |
| --- | --- |
| `npm run lint` | 0 problems |
| `npm run typecheck` | 0 errors |
| `npm run build` | emits `dist/` |
| `npm test` | 4 files, 37 tests passed |

What the tests cover:

- `tests/fsGuard.test.ts`: traversal, absolute, NUL, missing-path and junction-escape
  rejection, excluded folders, symlink skipping, and the file count, size and depth limits.
- `tests/envLeaks.test.ts`: planted positives with exact locations, a clean negative case,
  env ignore status, a canary value that never appears in output, skipping of dependencies and
  outside links, truncation, and an unchanged tree hash.
- `tests/wcagButtons.test.ts`: fixture positives, an accessible negative case, keyboard widget,
  spread and component edge cases, path rejection, and an unchanged tree hash.
- `tests/server.test.ts`: the real `Client` and `StdioClientTransport` drive the spawned server
  through initialize, `tools/list` and `tools/call`. The tests check output-schema conformance,
  `isError` results followed by a successful call, SDK input validation, the `maxFiles` limit,
  the unknown-tool protocol error and a client pinned to 2026-07-28. A raw spawn checks that
  every stdout line is a JSON-RPC 2.0 frame and that logs appear only on stderr. Secret values
  never appear on stdout or stderr. The audited copy and the committed fixture are unchanged.

Limitations: there is no HTTP transport. The tests ran on Windows, where directory junctions
stand in for symlinks. The gitignore check and the JSX rules are heuristics. The server was not
tested inside a third-party MCP host such as an IDE or a chat app; only the SDK client was used.
