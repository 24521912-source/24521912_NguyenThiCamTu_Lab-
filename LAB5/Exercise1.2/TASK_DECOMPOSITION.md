
# Task Decomposition — Lab 5, Exercise 1.2

## 1. Project Objective

Build a small REST API for the Reels application using
Express 5 and Mongoose 8.

The main goal is to implement an atomic endorsement counter
that remains correct when multiple requests update the same
reel concurrently.

The backend is developed independently from Exercise 1.1.
Frontend integration is outside the scope of this exercise.

## 2. Development Environment

- Operating system: Windows
- Editor: Visual Studio Code
- Terminal: PowerShell
- Node.js: v24.14.0
- npm: 11.9.0
- Git: 2.53.0
- Branch: main
- Working directory: Lab5/Exercise1.2
- Backend framework: Express 5
- Database library: Mongoose 8
- Database: MongoDB
- Proposed database setup: Docker
- Proposed module system: ES modules
- Proposed testing tools: Node.js test runner and Supertest

Docker availability must be verified before database setup.
The development and test databases must remain separate.

## 3. Scope

### In Scope

- Express 5 backend initialization
- Mongoose 8 database connection using async/await
- Environment variable configuration
- EvidenceReel schema
- Numeric endorsement counter
- Atomic endorsement endpoint
- Input validation and error handling
- Automated model and API tests
- Concurrent request verification
- Manual API checks
- Project documentation and Git commits

### Out of Scope

- Frontend integration
- Authentication
- Duplicate-voter prevention
- Firebase
- WebSockets
- MongoDB Change Streams
- WebMCP
- Later homework features

## 4. API Contract

### EvidenceReel Model

| Field | Type | Constraints |
|---|---|---|
| title | String | Required, trimmed |
| videoUrl | String | Required |
| fps | Number | Required, default 60 |
| verticalRecoilDeg | Number | Required |
| endorsements | Number | Default 0, minimum 0 |
| createdAt | Date | Automatic timestamp |
| updatedAt | Date | Automatic timestamp |

Compound index:

    { createdAt: -1, endorsements: -1 }

### Endorsement Endpoint

Method: PATCH

Path: /api/v2/reels/:id/endorse

The server increments the endorsement count by exactly one.

Required database operation:

    findByIdAndUpdate(
        id,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true }
    )

Expected responses:

- 200: Return the updated reel.
- 400: Return an error for a malformed ObjectId.
- 404: Return an error when the reel does not exist.
- 500: Return a generic internal server error.

The increment amount must not be controlled by the client.

The implementation must not use read-modify-write or upsert.

Atomicity applies to a single document. Repeated independent
requests are allowed and each successful request increments
the counter once.

The schema minimum does not validate the $inc operator itself.
The endpoint uses a fixed positive increment and valid
initial data.

## 5. Development Workflow

Each implementation task follows these steps:

1. Define the expected behavior.
2. Write a failing automated test when applicable.
3. Implement the smallest working solution.
4. Run the relevant tests.
5. Refactor if needed.
6. Verify the implementation.
7. Update the task status.
8. Create an atomic Git commit.

Task statuses:

- TODO
- IN PROGRESS
- BLOCKED
- DONE

## 6. Task Overview

| ID | Task | Dependency | Status |
|---|---|---|---|
| T01 | Project documentation | None | DONE |
| T02 | Initialize backend project | T01 | DONE |
| T03 | Environment and database connection | T02 | DONE |
| T04 | Implement EvidenceReel model | T03 | DONE |
| T05 | Set up Express application | T03 | DONE |
| T06 | Implement atomic endorsement endpoint | T04, T05 | DONE |
| T07 | Validate requests and handle errors | T06 | DONE |
| T08 | Verify concurrent endorsements | T07 | DONE |
| T09 | Seed data and perform manual API checks | T08 | DONE |
| T10 | Final verification and documentation | T09 | DONE |

## 7. Detailed Tasks

### T01 — Project Documentation

Objective:
Define the project scope, API contract and implementation plan.

Affected files:
- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md

Acceptance criteria:
- Existing project rules are preserved.
- Tasks have clear responsibilities and dependencies.
- The API contract is documented.
- Exercise 1.1 remains unchanged.
- An audit file is available for actual incidents.

Verification:
- Review the documentation manually.
- Run git diff --check.
- Review the staged files before committing.

Proposed commit:
docs(ex1.2): define backend scope and task plan

### T02 — Initialize Backend Project

Objective:
Create an independent Node.js backend project.

Affected files:
- package.json
- package-lock.json
- .gitignore

Acceptance criteria:
- npm project is initialized.
- Express major version 5 is installed.
- Mongoose major version 8 is installed.
- The selected module system is consistent.
- Supertest is installed as a development dependency.
- Dependencies and sensitive local files are ignored.
- The dependency lockfile is tracked.

Edge cases:
- Existing configuration must not be overwritten.
- Frontend dependencies must remain unchanged.

Verification:
- npm ls express mongoose supertest --depth=0
- npm run
- git status -sb

Proposed commit:
chore(ex1.2): initialize Express and Mongoose backend

### T03 — Environment and Database Connection

Objective:
Configure MongoDB and establish an asynchronous connection.

Affected files:
- .env.example
- .gitignore
- src/config/database.js
- test/database.test.js
- package.json, if scripts need updating

Acceptance criteria:
- MongoDB is available through the selected setup.
- The connection string is read from MONGODB_URI.
- Missing configuration produces a clear error.
- Database operations use async/await.
- No deprecated connection options or callbacks are used.
- Development and test databases are separate.
- Real credentials are not tracked by Git.

Edge cases:
- Missing environment variables
- Unavailable database server
- Invalid connection configuration

Verification:
- Run the database connection tests.
- Check the MongoDB service or Docker container.
- Run git check-ignore .env.

Proposed commit:
feat(ex1.2): configure asynchronous MongoDB connection

### T04 — Implement EvidenceReel Model

Objective:
Implement the model defined in the lecture contract.

Affected files:
- src/models/EvidenceReel.js
- test/EvidenceReel.test.js

Acceptance criteria:
- All required fields use the specified types.
- Titles are trimmed.
- The default fps is 60.
- The default endorsement count is 0.
- Negative endorsement values fail document validation.
- Automatic timestamps are enabled.
- The required compound index is declared.

Edge cases:
- Missing required fields
- Negative endorsement values
- Titles containing surrounding whitespace

Verification:
- Write failing model tests before implementation.
- Run npm test.
- Verify schema defaults and index definitions.

Proposed commit:
feat(ex1.2): implement EvidenceReel schema

### T05 — Set Up Express Application

Objective:
Create an Express application with a testable structure.

Affected files:
- src/app.js
- src/server.js
- test/app.test.js
- package.json

Acceptance criteria:
- Application construction is separate from server startup.
- The server awaits the MongoDB connection before listening.
- JSON request parsing is enabled.
- A small health endpoint is available for verification.
- The application can be imported by automated tests.

Edge cases:
- Unknown routes
- Invalid JSON
- Startup failure

Verification:
- Write application tests before implementation.
- Run npm test.
- Start the server and check the health endpoint.

Proposed commit:
feat(ex1.2): set up testable Express application

### T06 — Implement Atomic Endorsement Endpoint

Objective:
Increment a reel endorsement counter atomically.

Affected files:
- src/routes/reels.js
- src/app.js
- test/reels.test.js

Acceptance criteria:
- PATCH /api/v2/reels/:id/endorse is available.
- The endpoint uses findByIdAndUpdate with $inc.
- The update increments endorsements by exactly one.
- Both new and runValidators are set to true.
- A successful response returns the updated reel.
- A missing reel returns HTTP 404.
- The implementation does not use read-modify-write.

Edge cases:
- A reel with zero endorsements
- A reel with existing endorsements
- Repeated independent requests
- Client-supplied increment values

Verification:
- Write failing endpoint tests.
- Run npm test.
- Verify the database update contract.

Proposed commit:
feat(ex1.2): implement atomic reel endorsement endpoint

### T07 — Validate Requests and Handle Errors

Objective:
Handle invalid requests and unexpected database errors.

Affected files:
- src/routes/reels.js
- src/app.js
- test/reels.test.js

Acceptance criteria:
- Malformed ObjectIds return HTTP 400.
- Valid but missing IDs return HTTP 404.
- Unexpected database errors return HTTP 500.
- Internal error details and credentials are not exposed.
- Existing successful endpoint behavior remains unchanged.

Edge cases:
- Invalid ID format
- Nonexistent document
- Database operation failure

Verification:
- Add failing tests for error scenarios.
- Run npm test.
- Verify consistent JSON error responses.

Proposed commit:
fix(ex1.2): handle invalid reel IDs and database errors

### T08 — Verify Concurrent Endorsements

Objective:
Verify atomic increments against an isolated MongoDB database.

Affected files:
- test/endorse.integration.test.js
- package.json, if needed

Acceptance criteria:
- A dedicated test reel has a known initial count.
- Multiple PATCH requests are sent concurrently.
- Every request in the controlled test succeeds.
- The persisted endorsement count matches the expected count.
- Only test-created records are removed during cleanup.
- Database connections are closed after testing.

Test scenario:

    Initial count: 0
    Concurrent requests: 50
    Expected successful requests: 50
    Expected final count: 50

The final count must be read independently from the database.

These values are planned expectations, not measured results.

Edge cases:
- Lost updates
- Failed requests
- Unexpected initial values
- Test database isolation

Verification:
- Run npm run test:integration.
- Confirm the final persisted endorsement count.
- Run the existing automated tests.

Proposed commit:
test(ex1.2): verify concurrent atomic endorsements

### T09 — Seed Data and Perform Manual API Checks

Objective:
Create reproducible demonstration data and verify the API.

Affected files:
- scripts/seed.js
- package.json
- README.md

Acceptance criteria:
- A demonstration reel can be created safely.
- The script does not clear unrelated database records.
- The demonstration reel ID is available locally.
- Manual PATCH requests return the expected results.
- Repeated requests increase the endorsement count.
- Manual checks cover successful and invalid requests.

Verification:
- Run npm run seed.
- Start the backend.
- Send requests using PowerShell or curl.exe.
- Verify response status and endorsement values.

Proposed commit:
test(ex1.2): add demo data and manual API checks

### T10 — Final Verification and Documentation

Objective:
Verify the completed backend and document its usage.

Affected files:
- README.md
- FINAL_VERIFICATION.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md, only if actual entries exist

Acceptance criteria:
- All automated tests pass.
- Concurrent increments are verified using MongoDB.
- The backend can be started using documented commands.
- Environment variable setup is documented.
- No sensitive configuration is tracked.
- Exercise 1.1 remains unchanged.
- All task statuses reflect the actual work.
- Each completed task has its own Git commit.

Verification:
- npm test
- npm run test:integration
- Review startup and manual API checks.
- Run configured lint or syntax checks where applicable.
- git diff --check
- git status -sb
- git log --oneline

Proposed commit:
docs(ex1.2): finalize backend verification and documentation

## 8. Definition of Done

The exercise is complete when the backend satisfies the
EvidenceReel schema and atomic endorsement API contracts.

Automated tests and a real MongoDB concurrency test must
demonstrate the expected behavior.

All completed work must be documented and committed without
exposing credentials or modifying Exercise 1.1.

Verification results must reflect actual local execution,
not assumptions or invented evidence.
