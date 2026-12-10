
# Testing and verification

## Environment

- Windows and PowerShell
- Node.js 24
- React and Vite
- Express 5
- Mongoose 8
- MongoDB through Docker Desktop

## Automated testing

The frontend uses Node.js Test Runner, Vitest,
jsdom and React Testing Library.

The backend uses Node.js Test Runner and a separate
MongoDB test database.

Frontend integration tests use a simulated API.
Backend integration tests use a real MongoDB instance.

## Verification commands

Run from the project root:

    npm --prefix client test
    npm --prefix server test
    npm --prefix server run test:integration
    npm --prefix client run lint
    npm --prefix client run build

Configure TEST_MONGODB_URI before running backend
integration tests.

## Test coverage

- Direction mapping and asymmetric scoring
- Immutable swipe history
- LIFO undo and profile restoration
- Responsive card interface
- Keyboard and pointer interactions
- Duplicate action prevention
- API validation and error handling
- Persistent swipe and undo operations
- Concurrent request handling
- Database reconnection
- Failed mutations and lost responses
- History reconciliation after reload

## Automated verification results

| Check | Expected tests | Actual result |
| --- | ---: | --- |
| Frontend unit tests | 14 | Pending |
| Frontend Vitest tests | 54 | Pending |
| Backend tests | 19 | Pending |
| Backend integration tests | 10 | Pending |
| ESLint | - | Pending |
| Production build | - | Pending |

## Manual verification

| Scenario | Result |
| --- | --- |
| Button swipe controls | Pending |
| Keyboard swipe controls | Pending |
| Pointer and touch gestures | Pending |
| Asymmetric score calculation | Pending |
| Multiple LIFO undo operations | Pending |
| History restoration after reload | Pending |
| Empty deck handling | Pending |
| Short gesture cancellation | Pending |
| Rapid interaction handling | Pending |
| Network failure handling | Pending |
| History reconciliation | Pending |
| Responsive layout | Pending |

## Test data safety

Integration tests use a separate database named
swipe_deck_homework12_test.

Test records use unique identifiers and are removed
after execution.

The application database is not dropped or cleared.

## Known limitations

Browser-level verification is performed manually.

Frontend integration tests simulate the API transport.

Backend persistence tests reconnect to MongoDB and
restart the HTTP listener within the test process.
