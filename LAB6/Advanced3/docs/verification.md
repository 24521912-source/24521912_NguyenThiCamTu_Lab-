# Verification

Checked on 2026-12-24 with Windows 11 and Node.js 24.14.0, after a clean `npm ci`.

## Passed locally

| Check | Result |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed |
| `npm test` | 128 passed |
| `npm run test:e2e` | 9 passed, real headless Chromium |
| `actionlint` 1.7.12 on both workflows | Passed |
| Compiled server with production dependencies only | Started. No Origin: 403. Wrong Origin: 403. No token: 401. Valid request: 200 with three tools. |
| Preview image | Built and started with the limits from `preview.ps1`, on port 4183 because 4173 was in use. `/`: 200. Unknown path: 404. |
| Server image (`docker build .`) | Built and started. No Origin: 403. Wrong Origin: 403. No token: 401. Valid request: 200. |
| GitHub read client | Read the metadata of one public run and one public pull request from the real API |
| Gemini SDK request | The installed SDK sent the expected request to a local stand-in server |

What the tests replace: the model is mocked, and GitHub is a fake with the same response fields. The MCP client, HTTP server, browser, accessibility scan and Chrome traces are real.

Evidence from one local run on the preview page, served without the container:

| Measurement | Value |
|---|---|
| Accessibility findings | 0 |
| Lab LCP | 44.7 ms |
| Lab interaction latency | 9 ms |
| Trace events | 1856 |

## Not verified

| Item | Reason | How to check |
|---|---|---|
| Gemini calls the MCP server, and `Origin` arrives | No API key and no public HTTPS address | `npm run smoke:gemini`, see [compatibility.md](compatibility.md) |
| Evidence collected from the preview container | Port 4173 was in use during the container check | `.\scripts\preview.ps1 npm run collect` |
| Both workflows on a pull request | Nothing was pushed. `workflow_run` needs the workflow on the default branch. | Push, then open a test PR |
| Reading a real evidence artifact | Needs a workflow run | Same test PR |
| Fork pull request without secrets | Needs a fork | PR from a fork, then read its run log |
| One comment that is updated | Needs a deployed server and a test PR | Push twice to the test PR |
| Deployment over TLS | No hosting account was authorized | See "Deploy" in the README |

Branch protection on `main`: **not enabled**. The GitHub API reported `protected: false` and no rulesets on 2026-12-24.
