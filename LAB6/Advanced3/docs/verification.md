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

## Passed on GitHub Actions

[PR evidence run](https://github.com/24521912-source/24521912_NguyenThiCamTu_Lab-/actions/runs/51623222576) on draft pull request #1, 2026-12-24:

| Check | Result |
|---|---|
| Lint, types, tests and build | Passed: 128 tests and 9 browser tests |
| Evidence from the preview container (`preview.sh`) | 0 accessibility findings, lab LCP 32.2 ms, lab interaction latency 13.2 ms, 1810 trace events |
| Artifact | One `evidence.json` with the head SHA of the pull request |
| `PR review` workflow | Started after the first workflow. Its jobs were skipped because `MCP_URL` is not set. |

## Not verified

| Item | Reason | How to check |
|---|---|---|
| Gemini review from start to finish | Gemini called the server and `Origin` arrived, but the tool check rejected its answer | `npm run smoke:gemini`, see [compatibility.md](compatibility.md) |
| `PR review` jobs on a pull request | Need `MCP_URL`, a deployed server and a Gemini key | Configure them, then push to the test PR |
| MCP server reads a real evidence artifact | Needs a read-only GitHub token for the server | Same test PR |
| Fork pull request without secrets | Needs a fork | PR from a fork, then read its run log |
| One comment that is updated | Needs a deployed server and a test PR | Push twice to the test PR |
| Deployment over TLS | No hosting account was authorized | See "Deploy" in the README |

Branch protection on `main`: **not enabled**. The GitHub API reported `protected: false` and no rulesets on 2026-12-24.
