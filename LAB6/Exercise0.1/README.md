# Lab 6 - Exercise 0.1

## React 19 createRoot, TypeScript Strict & Auth Hygiene

An accessible authentication application developed for
the Web Application Development course.

The application demonstrates modern React architecture,
strict TypeScript, runtime validation, modular Firebase
Authentication, and safe authentication subscription
management.

## Features

- React 19 rendering with createRoot and StrictMode.
- Strict TypeScript configuration.
- Email and password authentication.
- User registration and sign-out.
- Authentication status management.
- Zod runtime validation.
- Stable authentication subscriptions.
- Automatic subscription cleanup.
- Accessible native HTML dialogs.
- Associated labels generated with useId.
- Keyboard-based form submission.
- Escape key handling and focus restoration.
- Field-level validation messages.
- Authentication error handling.
- Duplicate submission prevention while a form is pending.
- Responsive user interface.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React 19 | User interface |
| TypeScript | Static type safety |
| Vite | Development server and production build |
| Firebase Modular SDK | Authentication |
| Zod | Runtime validation |
| ESLint | Static code analysis |
| Vitest | Unit and integration testing |
| React Testing Library | Component testing |
| JSDOM | Simulated DOM environment |
| Playwright | Browser-based end-to-end testing |
| Google Chrome | E2E test browser |

## Prerequisites

- Node.js 24 or a compatible supported version.
- npm.
- Git.
- Google Chrome installed for E2E testing.
- A Firebase project for live authentication.

The development environment used for this exercise
is Windows with PowerShell and Visual Studio Code.

A real Firebase project is not required to execute
the automated test suites.

## Installation

Install dependencies using the committed lockfile:

```powershell
npm ci
```

Install Playwright browser dependencies:

```powershell
npx playwright install chromium
```

The E2E configuration uses the installed Google Chrome
browser through the Playwright Chrome channel.

## Firebase Configuration

### Create a Firebase Project

1. Open https://console.firebase.google.com/.
2. Create a Firebase project.
3. Register a Web application.
4. Open Authentication.
5. Enable the Email/Password sign-in provider.
6. Obtain the Firebase Web application configuration.

### Configure Environment Variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Skip this command if the local .env file already exists.

Configure the following variables:

```dotenv
VITE_FIREBASE_API_KEY=your_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_APP_ID=your_app_id
```

Replace the placeholders with the corresponding Firebase
Web application configuration values.

The actual .env file must not be committed.

Firebase Web configuration is client-side configuration.
It is not a substitute for authentication, authorization,
or server-side access control.

Never include service account credentials, private keys,
or user passwords in Vite environment variables.

## Running the Application

Start the development server:

```powershell
npm run dev
```

Open the local URL displayed in the terminal.

The application supports the following workflow:

1. Open the registration dialog.
2. Register with a valid email and password.
3. View the authenticated user status.
4. Sign out.
5. Sign in using the registered account.

## Project Structure

```text
Exercise0.1/
|-- src/
|   |-- auth/
|   |   |-- auth.types.ts
|   |   |-- auth.schemas.ts
|   |   |-- auth.service.ts
|   |   |-- useAuth.ts
|   |-- components/
|   |   |-- AuthDialog.tsx
|   |   |-- AuthForm.tsx
|   |   |-- AuthStatus.tsx
|   |   |-- LoginForm.tsx
|   |   |-- RegisterForm.tsx
|   |-- config/
|   |   |-- firebase.ts
|   |-- App.tsx
|   |-- main.tsx
|   |-- index.css
|   |-- vite-env.d.ts
|-- tests/
|   |-- e2e/
|   |   |-- support/
|   |   |   |-- auth.mock.ts
|   |   |-- auth.spec.ts
|   |-- App.test.tsx
|   |-- AuthDialog.test.tsx
|   |-- LoginForm.test.tsx
|   |-- RegisterForm.test.tsx
|   |-- auth.integration.test.tsx
|   |-- auth.schemas.test.ts
|   |-- auth.service.test.ts
|   |-- firebase.test.ts
|   |-- useAuth.test.tsx
|   |-- setup.ts
|-- .env.example
|-- .gitignore
|-- index.html
|-- package.json
|-- package-lock.json
|-- playwright.config.ts
|-- vite.config.ts
|-- eslint.config.js
|-- tsconfig.json
|-- tsconfig.app.json
|-- tsconfig.node.json
|-- Project_rules.md
|-- TASK_DECOMPOSITION.md
|-- AI_FAILURE_AUDIT.md
|-- README.md
```

## Application Architecture

The application separates presentation, validation,
authentication operations, and authentication state
management.

### Presentation Layer

React components provide accessible authentication forms,
native dialogs, and authentication status information.

### Validation Layer

Zod validates authentication payloads at runtime.

Login requires a valid email and a non-empty password.

Registration requires a valid email and a password
containing at least six characters. Additional Firebase
password policies may apply.

Invalid payloads are rejected before Firebase
authentication operations are executed.

### Authentication Service

The authentication service exposes login, registration,
and logout operations using the modular Firebase SDK.

Firebase initialization reuses the existing default app
when one is available.

### Authentication Lifecycle

The useAuth hook subscribes to onAuthStateChanged
inside a dedicated React effect.

The listener is independent of form input and
authentication state changes.

The unsubscribe function is called during effect cleanup.

React StrictMode may perform an additional development-only
effect setup and cleanup cycle. The implementation ensures
that only one active authentication subscription remains.

### Authentication State

The application distinguishes four authentication states:

- Loading
- Signed out
- Signed in
- Error

The interface is updated according to the current state.

## Accessibility

The application uses native HTML dialog elements.

Accessibility features include:

- Accessible dialog names.
- Explicitly associated input labels.
- Unique identifiers generated with useId.
- Keyboard navigation.
- Form submission through onSubmit.
- Escape key support.
- Initial input focus.
- Focus restoration to an available dialog trigger.
- Accessible validation and authentication error messages.
- Visible keyboard focus indicators.
- Responsive layouts.

## Verification Commands

### TypeScript

```powershell
npm run typecheck
```

### ESLint

```powershell
npm run lint
```

### Unit and Integration Tests

```powershell
npm run test
```

Run tests in watch mode:

```powershell
npm run test:watch
```

### End-to-End Tests

```powershell
npm run test:e2e
```

Run with a visible browser:

```powershell
npm run test:e2e -- --headed
```

Open the interactive Playwright interface:

```powershell
npm run test:e2e:ui
```

View the HTML report:

```powershell
npx playwright show-report
```

### Production Build

```powershell
npm run build
```

Preview the production build:

```powershell
npm run preview
```

## Automated Test Coverage

| Test Suite | Number of Tests |
| --- | ---: |
| Firebase configuration | 4 |
| Authentication schemas | 15 |
| Authentication service | 11 |
| Authentication lifecycle | 10 |
| Application | 9 |
| Authentication dialog | 4 |
| Login form | 6 |
| Registration form | 4 |
| Authentication integration | 3 |
| Playwright E2E | 7 |
| Total | 73 |

The test suite contains 66 unit and integration tests
and 7 browser-based end-to-end tests.

The numbers describe the implemented test cases.
Actual verification results are determined by running
the test commands.

## Testing Strategy

### Unit Testing

Unit tests verify runtime validation, authentication
operations, subscription cleanup, and component behavior.

Firebase operations are mocked to avoid dependencies
on real accounts or network connectivity.

Native dialog methods are simulated in JSDOM because
the test environment does not fully implement the
browser dialog API.

### Integration Testing

Integration tests verify the interaction between
React components, Zod validation, the authentication
service, and the authentication lifecycle hook.

The Firebase boundary is mocked while the application
logic remains active.

### End-to-End Testing

Playwright executes authentication scenarios in
Google Chrome.

The E2E development server runs in a dedicated mode
on port 4174.

A test-only authentication adapter provides deterministic
authentication behavior and subscription statistics.

The adapter is not enabled in normal development
or production builds.

### Live Firebase Verification

Automated tests do not establish connectivity with
a real Firebase Authentication project.

To verify live authentication, configure the local
environment, enable the Email/Password provider,
and manually test registration, sign-in, and sign-out
using a disposable test account.

## Troubleshooting

### Missing Firebase Configuration

Check that the required VITE_FIREBASE variables
are present in the local .env file.

Restart the development server after changing
environment variables.

### Authentication Provider Not Enabled

Enable Email/Password authentication in Firebase Console.

### Playwright Browser Launch Failure

The bundled Chromium Headless Shell produced a
spawn UNKNOWN error in the Windows development
environment.

The Playwright configuration uses the Google Chrome
channel as a working alternative.

Ensure Google Chrome is installed before running
the E2E tests.

### Port Already in Use

Stop any process occupying port 4174 before
executing the E2E tests.

### Build Warnings

Dependency-related build warnings may appear.

Inspect the build output and exit status before
determining whether the production build succeeded.

Do not modify dependency files directly in node_modules.

## Security Considerations

- Actual environment files are excluded from Git.
- No service account private keys are stored in the client.
- User passwords are not committed to the repository.
- Automated tests use synthetic credentials.
- Authentication requests are validated at runtime.
- Authentication subscriptions are cleaned up.
- Test-only authentication logic is excluded from
  the production build.

## Known Limitations

- The application supports email and password
  authentication only.
- Password reset and social authentication are
  outside the exercise scope.
- Closing a dialog does not cancel an authentication
  request that has already been sent.
- Duplicate submission prevention is scoped to the
  current mounted form.
- The E2E adapter does not simulate all Firebase
  backend behavior or session persistence.
- The accessibility tests cover selected keyboard,
  focus, validation, and responsive layout behavior.
  They do not constitute a full accessibility audit.

## Development Process

The implementation is divided into seven tasks:

1. Project Governance and Task Planning.
2. React 19 and TypeScript Foundation.
3. Firebase Configuration and Zod Validation.
4. Authentication Lifecycle and Subscription Hygiene.
5. Accessible Authentication UI.
6. Integration and Playwright Verification.
7. Final Quality Checks and Documentation.

See TASK_DECOMPOSITION.md for the task objectives,
acceptance criteria, verification commands, and
commit conventions.

See AI_FAILURE_AUDIT.md for documented AI-generated
implementation and testing failures, their causes,
manual corrections, and actual verification results.

## Scope

This project implements Lab 6 Exercise 0.1 only.

Backend services, media features, and subsequent
Lab 6 exercises are outside the project scope.