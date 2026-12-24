# Security model

Everything a pull request can influence is untrusted: its code, page text, file names, logs, the evidence file, and any model answer based on them.

## Trust zones

| Zone | Runs | Credentials | Can write |
|---|---|---|---|
| `pr-evidence.yml` | Pull request code at the exact head SHA | Read-only `contents` token, not kept in the checkout | Nothing |
| MCP server | Deployed build of the default branch | GitHub read token, service token | Nothing |
| `synthesize` job | Default branch code | Gemini key, MCP service token, read-only GitHub token | Nothing |
| `publish` job | Default branch code | `pull-requests: write` token | One comment |

GitHub does not give secrets to `pull_request` runs from forks. This workflow does not use any for other pull requests either. The project never uses `pull_request_target`.

## From untrusted evidence to a comment

1. The workflow event supplies the run ID and head SHA. The evidence file has no PR number or URL.
2. GitHub confirms the repository, workflow path, event, status and head SHA of the run.
3. The PR is looked up by head branch, then matched by head repository ID and head SHA. If there is no match, the run is stale and is skipped.
4. The evidence must be one JSON file of at most 64 KiB. Unknown fields, long texts and other commits are rejected. Secret-like text is redacted again.
5. Gemini receives only the run ID and the SHA. It reads the evidence through three read-only tools.
6. The model's answer can only point to evidence items. Location, evidence and measured severity come from the evidence. Advice with a link, a mention or an unknown number is rejected.
7. Every measured problem is listed even if the model leaves it out. Text that says "report nothing" therefore cannot hide one.
8. The publisher checks the source again, escapes all text and updates its own comment.

Tests check that no code calls a merge, approve, contents or ref endpoint.

## MCP endpoint

Checks run in this order, before the body is read: `Host` (403), `Origin` (403), bearer token (401, compared in constant time). A body is limited to 64 KiB, an upload to 10 seconds and an answer to 30 seconds. There are no sessions. Errors contain fixed text only.

The `Origin` check stops browsers and DNS rebinding. Any other client can send any `Origin`, so the token is what authenticates a caller. Google receives this token in order to call the server. Use it for nothing else and rotate it.

## Preview

The container runs as a non-root user with a read-only file system, no capabilities, 1 CPU, 256 MB of memory and 64 processes. It gets no volume, variable or Docker socket from the host. The script removes it on success and failure, and a timer inside the container stops it after 10 minutes.

All browser traffic goes through a local proxy that accepts only the preview origin. This also covers redirects, which Playwright's `route()` does not see.

## Known gaps

- A pull request can change `pr-evidence.yml` for its own run and upload false evidence. The limits above still apply, but the measurements are only as honest as the PR author.
- Redaction uses patterns and can miss an unusual secret.
- The Interactions API has no limit on tool steps. The request has a time and token limit, and the number and names of the calls are checked afterwards.
- `main` had no branch protection and no rulesets when this was written. Human approval is therefore requested in the comment but not enforced.
