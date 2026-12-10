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