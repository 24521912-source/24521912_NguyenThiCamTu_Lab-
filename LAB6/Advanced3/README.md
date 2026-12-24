# MCP Pull Request Reviewer

Lab 6, Advanced 3 (bonus homework 3). When a pull request changes this project, GitHub Actions opens the change in a throwaway preview, measures it in a real browser, and lets Gemini read the results through a remote MCP server. A separate job posts one review comment. A human still has to approve and merge.

**State:** all local checks pass. Both containers build and run locally. The evidence workflow passed on a test pull request. The live parts (Gemini, the review comment, deployment) have not run yet. See [docs/verification.md](docs/verification.md).

## How it works

```text
Pull request
   |
   v
pr-evidence.yml   untrusted: runs PR code, no secrets, read-only token
   preview container -> headless Chromium -> evidence.json
   |
   v
pr-review.yml     trusted: runs only code from the default branch
   synthesize:  check run, commit and PR with GitHub
                Gemini -- POST /mcp --> MCP server --> GitHub (read-only)
                check the answer against the evidence -> review.json
   publish:     check again -> create or update one comment
```

| Path | Content |
|---|---|
| `src/http/`, `src/config.ts` | `POST /mcp`, Origin, Host and token checks, limits |
| `src/mcp/` | MCP server and its three read-only tools |
| `src/github/read-client.ts` | GET-only GitHub client that verifies a run and loads its evidence |
| `src/evidence/` | axe-core findings, ARIA tree and Chrome trace of the preview |
| `src/review/` | Gemini request, validation of the answer, Markdown table |
| `src/publish/` | The only code that writes to GitHub: one comment |
| `preview/` | Sample page under review and its container |

| Tool | Returns |
|---|---|
| `get_diff_metadata` | Changed files with line counts, no file contents |
| `get_accessibility_findings` | axe-core WCAG A/AA findings and the ARIA tree |
| `get_performance_summary` | Lab LCP and lab interaction latency |

Each tool takes only `run_id` and `head_sha`.

## Run the checks

Requirements: Node.js 22.18 or newer. Docker is needed only for the preview container.

```bash
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Collect evidence from the preview container:

```powershell
$env:HEAD_SHA = git rev-parse HEAD
.\scripts\preview.ps1 npm run collect      # Linux: bash scripts/preview.sh npm run collect
```

The result is `evidence/evidence.json`.

## Run the MCP server

Copy `.env.example` to `.env`, fill it in and run `npm start`. The server refuses to start when a value is missing.

| Variable | Meaning |
|---|---|
| `MCP_ALLOWED_ORIGINS` | Exact trusted origins. A missing or different `Origin` gets 403. |
| `MCP_ALLOWED_HOSTS` | Exact `Host` values, which stops DNS rebinding |
| `MCP_AUTH_TOKEN` | Service token, at least 32 characters. A wrong token gets 401. |
| `GITHUB_REPOSITORY` | The only repository the tools can read |
| `GITHUB_READ_TOKEN` | Fine-grained token with read access to Actions and Pull requests |

`npm run smoke:gemini` checks the real path from Gemini to this server. [docs/compatibility.md](docs/compatibility.md) lists the steps.

## Deploy

1. Build the `Dockerfile` on a host that provides HTTPS and set the variables above. Use the public host name in `MCP_ALLOWED_HOSTS`.
2. In the GitHub repository, add the secrets `GEMINI_API_KEY` and `MCP_AUTH_TOKEN`.
3. Add the variables `GEMINI_MODEL`, `MCP_URL` (`https://<host>/mcp`) and `MCP_ORIGIN` (one of the allowed origins).
4. Protect `main`: require a pull request and one approval.

`pr-review.yml` does nothing until `MCP_URL` is set.

## Lecture and SDK differences

| Lecture | Here |
|---|---|
| Check `MCP-Protocol-Version` and `Mcp-Method` | MCP SDK 2.6.0 does this and answers a contradiction with 400 |
| Reject a wrong `Origin` with 403 | Own check, because the SDK lets a missing `Origin` pass |
| `initialize` | Replaced by `server/discover` in 2026-07-28. It still works for 2025-era clients. |
| INP trace | One lab click is measured. INP is a field metric, so the value is not called INP. |

## Limitations

- axe-core finds only part of all accessibility problems. An empty table does not mean WCAG conformance.
- One lab run is noisy. The reference values (2500 ms, 200 ms) are Web Vitals limits for field data.
- A pull request controls the page and the workflow that measures it, so its author can falsify the evidence. It cannot reach secrets that way.
- Only the page in `preview/app` is reviewed, on the route `/`. Code changes appear as file names and line counts.
- The preview container can open outgoing connections. The browser cannot.

More detail: [docs/security.md](docs/security.md).
