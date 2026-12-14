# AI Failure Audit — Lab 6, Exercise 2.2

Genuine failures in AI-generated code, recorded with the owner's permission. Each defect was caught by a project check before its task commit; the commit listed is where the correction landed. Deliberately seeded fixture defects (the unlabeled button, the console error, the 404 request and the prompt-injection text) are test fixtures and are not listed here.

## 1. 2026-12-14 — T03 — TypeScript parameter properties broke erasable-syntax mode

- **Original prompt/context:** Implement a guarded MCP client (`src/mcp/client.ts`) for T03 in a project whose `tsconfig.json` enables `erasableSyntaxOnly`, because the sources run directly with Node's type stripping.
- **Faulty output and observed error:** The generated class used constructor parameter properties (`private constructor(readonly name: string, private readonly client: Client, ...)`). `npm run typecheck` failed with `TS1294: This syntax is not allowed when 'erasableSyntaxOnly' is enabled` on five lines.
- **Architectural root cause:** The generator applied a common TypeScript idiom without accounting for the runtime model chosen in T01. Node type stripping can only erase types, and parameter properties generate runtime assignments.
- **Manual correction and why it works:** Declared the fields explicitly and assigned them in the constructor body. This is plain JavaScript plus erasable annotations, so it is valid under both `tsc` and Node type stripping.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm test` passed with 22 tests at that point.
- **Remediation commit:** `793a61b`

## 2. 2026-12-14 — T07 — A never-returning tool `execute` broke AI SDK type inference

- **Original prompt/context:** Add an `applyPatch` tool whose `execute` always refuses, so that writes happen only through the host approval flow (`src/tools/qaTools.ts`).
- **Faulty output and observed error:** `execute: async () => { throw new Error(...) }`. Its inferred return type `Promise<never>` made `tool()` infer the tool output as `never`. `npm run typecheck` failed with `TS2769: No overload matches this call ... Type '{ proposalId: string; }' is not assignable to type 'never'`.
- **Architectural root cause:** The `tool()` helper in `ai@7` infers input and output generics together from `inputSchema` and `execute`. An unannotated throwing function makes that inference fail.
- **Manual correction and why it works:** Annotated the return type explicitly as `async (): Promise<string> => { throw ... }`. The output type is then concrete, and the refusal behavior is unchanged.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm test` passed with 57 tests, including the approval-pause test that checks the file is not modified.
- **Remediation commit:** `6c31988`

## 3. 2026-12-14 — T08 — Test helper violated `exactOptionalPropertyTypes`

- **Original prompt/context:** Record the `@google/genai` requests sent by the Gemini adapter in `tests/providers/gemini.test.ts`, with the abort signal removed.
- **Faulty output and observed error:** `structuredClone({ ...request, config: { ...request.config, abortSignal: undefined } })`. `npm run typecheck` failed with `TS2345: Type 'undefined' is not assignable to type 'AbortSignal'`.
- **Architectural root cause:** With `exactOptionalPropertyTypes`, an optional property cannot be set explicitly to `undefined`. The generated code ignored this strict setting from T01.
- **Manual correction and why it works:** Serialized the request with `JSON.parse(JSON.stringify(request))`. This drops the non-serializable signal and keeps a plain data copy for the assertions.
- **Verification commands and actual results:** `npm run typecheck` passed; `npm test` passed with 68 tests.
- **Remediation commit:** `4b65390`

## 4. 2026-12-14 — T09 — End-to-end assertion matched `aria-labelledby`

- **Original prompt/context:** Assert in `tests/e2e/workflow.test.ts` that the tracked pristine fixture stays unpatched after an approved run.
- **Faulty output and observed error:** `expect(await pristine()).not.toContain('aria-label')`. `npm run test:e2e` failed because the fixture legitimately contains `<article aria-labelledby="post-1-title">`, which includes the substring `aria-label`.
- **Architectural root cause:** The assertion checked for a substring instead of the specific attribute that the patch introduces.
- **Manual correction and why it works:** Asserted on the attribute form, `not.toContain('aria-label="')`. This matches only an `aria-label` attribute assignment, and the test keeps its original strength.
- **Verification commands and actual results:** `npm run test:e2e` passed 4 of 4 tests against the live Playwright and DevTools MCP servers.
- **Remediation commit:** `b281189`
