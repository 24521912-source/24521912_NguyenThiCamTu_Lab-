### Incident 01 - Rollup dependency replacement failure

- Task and date: T02 - December 10, 2026

- AI suggestion or broken snippet:
  The AI suggested using the npm overrides configuration
  to replace the native Rollup package with
  @rollup/wasm-node, followed by running npm install.

- Observed problem:
  The installation reported that all packages were up to
  date. However, the frontend build still failed with
  ERR_DLOPEN_FAILED because Windows Application Control
  blocked the native Rollup binary.

- Root cause:
  The suggested dependency override did not actually
  replace the installed native Rollup package.
  The exact reason for the failed dependency resolution
  has not been confirmed yet.

- Manual fix or exact changed code:
  [Describe the solution that actually fixed the issue.]

- Verification:
  [Record the actual build, lint and test results after
  applying the fix.]

- Lesson learned:
  Adding an npm override does not necessarily mean that
  the installed dependency has been replaced successfully.
  The actual installed package should be checked before
  assuming that the problem is resolved.

- Related commit or local evidence:
  [Add the T02 commit hash or relevant terminal output.]