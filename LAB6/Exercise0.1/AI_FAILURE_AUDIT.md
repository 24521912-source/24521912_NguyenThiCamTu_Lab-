## Incident 01 — Incorrect StrictMode Test Configuration

- Date: 2026-12-11
- Task: T04 — Authentication Lifecycle and Subscription Hygiene
- Affected file: tests/useAuth.test.tsx

### 1. Original Prompt

[Paste the relevant part of the original prompt here.]

The requirement was to verify authentication listener
cleanup under React 19 StrictMode and ensure that typing
does not cause repeated subscriptions.

### 2. Faulty AI Output

The AI suggested testing the authentication hook using
a custom StrictMode wrapper:

    function StrictWrapper({
      children,
    }: PropsWithChildren) {
      return <StrictMode>{children}</StrictMode>;
    }

    const { unmount } = renderHook(
      () => useAuth(),
      {
        wrapper: StrictWrapper,
      },
    );

The test expected at least two authentication
subscriptions, but only one subscription occurred.

Observed error:

    AssertionError: expected 1 to be greater than
    or equal to 2

Initial test results:

- Passed: 9
- Failed: 1

### 3. Architectural Root Cause

The AI did not properly account for the difference
between root-level StrictMode and nested StrictMode
in React 19.

A nested StrictMode boundary does not necessarily
trigger the additional effect setup and cleanup
cycle during initial mounting.

Therefore, the test configuration did not guarantee
the lifecycle behavior required by the assertion.

The observed failure was related to the testing
configuration rather than the authentication listener
implementation itself.

### 4. Manual Fix and Verification

Proposed correction:

Use the reactStrictMode option provided by React
Testing Library instead of the custom wrapper.

    const { unmount } = renderHook(
      () => useAuth(),
      {
        reactStrictMode: true,
      },
    );

Keep StrictMode enabled and preserve the original
subscription cleanup assertions.

Verification commands:

    npm run test -- tests/useAuth.test.tsx
    npm run typecheck
    npm run lint
    npm run test
    npm run build

Actual verification results:

- Authentication lifecycle tests:
- Total unit tests:
- TypeScript:
- ESLint:
- Production build:

Commit reference:

- Commit hash:
- Commit message:


## Incident 02 — Unsupported Native Dialog Methods in JSDOM

- Date: 2026-12-11
- Task: T05 — Accessible Authentication UI
- Affected file: tests/setup.ts

### 1. Original Prompt

[Paste the relevant original prompt here.]

### 2. Faulty AI Output

The AI used vi.spyOn() to mock the showModal()
and close() methods of HTMLDialogElement.

Observed error:

Error: The property "showModal" is not defined
on the object.

Initial verification results:

- Test files: 8 failed
- Unit tests: 63 failed
- TypeScript: Passed
- ESLint: Passed
- Production build: Passed with warnings

### 3. Architectural Root Cause

The AI incorrectly assumed that the JSDOM environment
already implemented native dialog methods.

The vi.spyOn() function requires an existing property.
Since showModal() was unavailable, the shared test
setup failed before individual tests could execute.

This caused all test suites to fail.

### 4. Manual Fix and Verification

The proposed correction replaces vi.spyOn() with
Object.defineProperty() to define the missing dialog
methods in the test environment.

The production authentication implementation
remains unchanged.

Verification commands:

    npm run typecheck
    npm run lint
    npm run test
    npm run build

Actual verification results:

- TypeScript:
- ESLint:
- Unit tests:
- Production build:

Commit reference: