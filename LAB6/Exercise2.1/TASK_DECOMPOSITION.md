# Task Decomposition — Lab 6, Exercise 2.1: Custom MCP Server (v2 SDK)

## Context

- Primary requirement: Lab 6 PDF page 13. Related Sprint 3 examples: pages 17 and 26.
- Starting state: the exercise folder contained only `Project_rules.md`, an empty
  `TASK_DECOMPOSITION.md` and an `AI_FAILURE_AUDIT.md` heading. No code, no lockfile.
- Verified package facts (npm registry, 2026-12-14):
  - `@modelcontextprotocol/server@2.5.0` and `@modelcontextprotocol/client@2.5.0` are the
    published split v2 SDK. They depend on `zod@^4.2.0`. Strict slide compliance is possible;
    no legacy `@modelcontextprotocol/sdk` v1 fallback is used.
  - `typescript@7.x` (native port) exposes no stable JS compiler API and
    `typescript-eslint@8.75.0` requires `typescript >=4.8.4 <6.1.0`, so `typescript@6.0.3`
    is pinned. It is also used at runtime as the JSX parser.
- Runtime: Node.js 24 (native type stripping runs `src/*.ts` directly; `tsc` builds `dist/`).

## Status legend

`TODO` · `IN PROGRESS` · `DONE` · `CONDITIONAL` (optional requirement, not implemented)

## Tasks

### T01 — Project baseline and plan

- Status: DONE
- Goal: Standalone strict TypeScript ESM package with lint, typecheck, test and build scripts.
- Prerequisites: none.
- Affected paths: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.js`,
  `.gitignore`, `README.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md`.
- Acceptance criteria:
  - Dependencies: `@modelcontextprotocol/server`, `zod` (v4, imported as `zod/v4`),
    `typescript`; dev: `@modelcontextprotocol/client`, `vitest`, `eslint`,
    `typescript-eslint`, `@eslint/js`, `@types/node`.
  - `strict: true` and lockfile tracked; `node_modules`, `dist`, coverage and `.env*` ignored.
  - Audit file holds only a heading.
- Verification: `npm ls --depth=0`, `npm run lint` (typecheck runs from T02, once `src/` exists).
- Commit: `chore(lab6-ex21): set up strict typescript mcp server baseline`

### T02 — Path confinement and bounded walker

- Status: DONE
- Goal: Read-only helpers that confine every audit to the configured root.
- Prerequisites: T01.
- Affected paths: `src/fsGuard.ts`, `tests/fsGuard.test.ts`, `tests/helpers.ts`.
- Acceptance criteria:
  - Rejects absolute paths, `..` traversal, NUL bytes, missing paths and targets whose
    real path escapes the root (symlink escape).
  - Walker skips symlinks, `node_modules`, `dist`, `build`, `coverage`, `.git` and other
    generated folders; bounds file count, file size and depth and reports truncation.
- Verification: `npx vitest run tests/fsGuard.test.ts`.
- Commit: `feat(lab6-ex21): confine audits to a canonical root with bounded walking`

### T03 — `check_env_leaks` scanner

- Status: DONE
- Goal: Detect synthetic hardcoded secrets, obsolete Heroku URLs and un-ignored `.env` files.
- Prerequisites: T02.
- Affected paths: `src/envLeaks.ts`, `tests/envLeaks.test.ts`, `fixtures/sample-app/**`.
- Acceptance criteria:
  - Findings contain only relative path, line, column and rule ID — never matched text.
  - `.env*` files are reported by name and ignore status only; their contents are never read.
  - Clean files yield no findings (negative case).
- Verification: `npx vitest run tests/envLeaks.test.ts`.
- Commit: `feat(lab6-ex21): add redacted env leak scanner`

### T04 — `audit_wcag_buttons` checker

- Status: DONE
- Goal: Parse JSX/TSX and flag clickable non-semantic elements and unnamed buttons.
- Prerequisites: T02.
- Affected paths: `src/wcagButtons.ts`, `tests/wcagButtons.test.ts`, `fixtures/sample-app/**`.
- Acceptance criteria:
  - Uses the TypeScript parser (not regex) and reports path, line, column, element, rule ID.
  - Accessible buttons (text, `aria-label`, `aria-labelledby`, `title`, `img alt`, dynamic
    expression) produce no findings.
  - Documented as a static heuristic, not a complete WCAG audit.
- Verification: `npx vitest run tests/wcagButtons.test.ts`.
- Commit: `feat(lab6-ex21): add jsx button accessibility checker`

### T05 — MCP server over stdio and protocol tests

- Status: DONE
- Goal: Register both tools with `server.registerTool(name, { description, inputSchema,
  outputSchema }, handler)` and serve them over `StdioServerTransport`.
- Prerequisites: T03, T04.
- Affected paths: `src/server.ts`, `src/index.ts`, `tests/server.test.ts`.
- Acceptance criteria:
  - Successful results return `structuredContent` matching the Zod v4 output schema plus a
    text `content` block.
  - Expected failures return `isError: true` with text content; the process keeps running and
    a follow-up call succeeds.
  - Invalid input is rejected through the SDK; unknown tools are protocol-level errors.
  - A real client (`@modelcontextprotocol/client` + `StdioClientTransport`) performs
    initialize, `tools/list` and `tools/call` against the spawned server.
  - Raw spawn check: every stdout line is a JSON-RPC 2.0 frame; diagnostics go to stderr only
    and never contain secret values.
  - The fixture is unchanged after all calls (read-only).
- Verification: `npm test`, `npm run build`.
- Commit: `feat(lab6-ex21): serve audit tools over stdio with protocol tests`

### T06 — Streamable HTTP transport

- Status: CONDITIONAL — not implemented
- Reason: page 13 requires HTTP security only "if used"; stdio is the required minimal
  demonstration. Origin/loopback criteria are therefore untested. Rules to apply if added:
  bind `127.0.0.1`, strict Origin allowlist with HTTP 403, no wildcard CORS.

### T07 — Documentation and final review

- Status: TODO
- Goal: README with setup, tool schemas, sample client calls, transport choice, safety
  boundaries, actual results and a Vietnamese defense summary; final full check.
- Prerequisites: T05.
- Affected paths: `README.md`, `TASK_DECOMPOSITION.md`.
- Acceptance criteria: all scripts pass; statuses match evidence; limitations listed.
- Verification: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Commit: `docs(lab6-ex21): document mcp audit server and verification results`
