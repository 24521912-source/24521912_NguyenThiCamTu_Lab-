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

  ### Incident - Rollup dependency override conflict

- Task and date:
  T06 - December 10, 2026.

- AI suggestion or broken snippet:
  The AI suggested installing Vitest, jsdom and React
  Testing Library without checking the existing Rollup
  dependency configuration from T02.

- Observed problem:
  npm failed to install the testing dependencies and
  returned an EOVERRIDE error.

- Root cause:
  The Rollup version specifier in devDependencies
  did not match the one in overrides.

- Manual fix or exact changed code:
  Set both devDependencies.rollup and overrides.rollup
  to npm:@rollup/wasm-node@4.70.2.

- Verification:
  [Record the actual installation, build and lint results.]

- Lesson learned:
  Existing dependency configurations should be checked
  before installing new packages. Direct dependencies
  and their overrides must use matching version specifiers.

- Related commit or local evidence:
  npm error code EOVERRIDE.
  [Add the commit hash after completing T06.]