### Incident 001 - Dependency version conflict

- Task: T02 - Application scaffold and environment setup

- Date: 2026-12-10

- AI suggestion or broken snippet:
  The AI suggested installing Vitest 4 without specifying
  a compatible version of @testing-library/jest-dom.

- Observed problem:
  The npm installation failed with an ERESOLVE error.
  As a result, the development dependencies were not
  installed, and the lint command could not find ESLint.

- Root cause:
  npm selected @testing-library/jest-dom version 8.0.0,
  which requires Vitest 5, while the project was using
  Vitest 4.1.12.

- Manual fix or exact changed code:
  Changed @testing-library/jest-dom to version 7
  and ran the installation command again without using
  --force or --legacy-peer-deps.

- Verification:
  [Record the actual results of npm install, npm run lint,
  npm run test, and npm run build.]

- Lesson learned:
  AI-generated installation commands may contain
  incompatible package versions. Peer dependencies
  should be checked before installing libraries.

- Related commit or local evidence:
  [Add the T02 commit hash or terminal error output.]

  ### Incident 002 - Duplicate React component keys

- Task: T08 - Appeal staging and consent workflow

- Date: 2026-12-10

- AI suggestion or broken snippet:
  The AI assigned the same React key to EvidenceDetails
  and AppealPanel using selectedEvidence.id.

- Observed problem:
  React reported duplicate key warnings during testing.
  The stale telemetry request test also failed because
  the previous request was not aborted as expected.

  Before the correction, 191 out of 192 tests passed.

- Root cause:
  Both sibling components shared the same key.
  This caused unreliable component reconciliation
  and interfered with component lifecycle cleanup.

- Manual fix or exact changed code:
  Assign a different key prefix to each component.

  EvidenceDetails:
  key={`details-${selectedEvidence.id}`}

  AppealPanel:
  key={`appeal-${selectedEvidence.id}`}

- Verification:
  [Record the actual results after applying the fix,
  including the stale request test, full regression
  suite, lint, build, and duplicate key warnings.]

- Lesson learned:
  React keys must be unique among sibling components.
  Incorrect keys can affect component identity,
  effect cleanup, and asynchronous request handling.

- Related commit or local evidence:
  [Record the T08 commit hash or terminal test output.]