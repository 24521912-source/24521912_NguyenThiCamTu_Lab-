
# Full-Stack Interactive Swipe Deck

Lab 4 Homework 1.2 - Hen Ho Nhung Khong Yeu edition.

## Technology stack

- React and Vite
- JavaScript
- Node.js
- Express
- MongoDB
- Mongoose 8
## Development environment

- Node.js 24
- npm
- Windows PowerShell

## Frontend setup

Run the following commands from the project root:

    npm --prefix client install
    npm --prefix client run dev

Frontend URL:

    http://localhost:5173

## Backend setup

Run the following commands from the project root:

    npm --prefix server install
    Copy-Item server/.env.example server/.env
    npm --prefix server run dev

Backend URL:

    http://127.0.0.1:3001

Only copy the example environment file when a local
environment file does not already exist.

Keep the frontend and backend running in separate terminals.

## Database setup

A running MongoDB instance is required.

Configure MONGODB_URI in server/.env using the example
environment file as a reference.

The default database name is swipe_deck_homework12.

Seed the fictional profiles from the project root:

    npm --prefix server run seed

The seed script can be executed multiple times without
creating duplicate profiles.

## Profiles endpoint

    GET /api/profiles

Returns profiles ordered by their display order.

The application uses stable profile identifiers to keep
profile references consistent across database seeding
and application reloads.

## Data models

- Profile: Stores fictional user profiles.
- Swipe: Stores individual swipe actions.

Each swipe contains an action ID, session ID, profile ID,
action type and sequence number.

The score is not stored in the database because it will
be derived from swipe history.

## Health endpoint

    GET /api/health

The endpoint returns HTTP 200 when the Express application
is running.

## Verification commands

    npm --prefix client run lint
    npm --prefix client run build
    npm --prefix server test

## Swipe API

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /api/swipe | Create a swipe action |
| GET | /api/swipes/:sessionId | Retrieve session history |
| DELETE | /api/swipes/:sessionId/latest/:actionId | Undo the latest swipe |

A swipe request requires an action ID, session ID,
profile ID and action type.

Supported actions:

- LIKE
- PASS
- SUPER_LIKE

The server assigns the sequence number automatically.
Duplicate actions and duplicate profile swipes within
the same session are rejected.

Undo follows the Last-In, First-Out principle.
Only the latest action can be removed.

## Session consistency

Requests belonging to the same session are serialized
within a single Express process.

MongoDB unique indexes provide additional protection
against duplicate actions and sequence numbers.

Swipe history is persisted in MongoDB and can be
retrieved after restarting the application.

## Swipe integration tests

Configure TEST_MONGODB_URI to point to an available
MongoDB instance.

The tests use a separate database named
swipe_deck_homework12_test.

Run the following commands from the project root:

    npm --prefix server run test:swipes
    npm --prefix server test

The integration suite is skipped when the test
database URI is not configured.

## Frontend state management

Swipe history is managed using an immutable array.

The supported direction mappings are:

| Direction | Action | Score |
| --- | --- | --- |
| Left | PASS | -5 |
| Right | LIKE | +10 |
| Up | SUPER_LIKE | -5 |

The original scoring rule is preserved: LIKE adds
10 points and every other action subtracts 5 points.

The score and remaining profiles are derived from
swipe history rather than stored as separate states.

Undo removes the latest action using slice(0, -1).
This automatically restores the corresponding profile
and reverses its score contribution.

The core logic rejects invalid directions, duplicate
action IDs and stale interactions.

## Frontend unit tests

Run the following command from the project root:

    npm --prefix client test

The tests use the built-in Node.js test runner to verify
the core swipe logic independently of the user interface.

## Current limitations
## Current limitations

The application is designed for local development
with a single Express process.

Session identifiers group history but do not provide
authentication or authorization.

Cross-tab synchronization is not automatic.

Multi-instance deployment would require additional
concurrency control.

The server validates profile existence but does not
enforce the frontend deck display order.
## Swipe deck interface

The responsive interface includes profile cards,
score statistics, swipe controls and action history.

Users can like, pass, super like and undo using
accessible buttons.

The interface currently uses fictional local profiles.
Keyboard gestures, pointer gestures and API integration
will be implemented in later tasks.

## Frontend UI tests

Component tests use Vitest, jsdom and React Testing Library.

    npm --prefix client run test:ui

Run all frontend tests:

    npm --prefix client test
    ## Keyboard controls

| Key | Action |
| --- | --- |
| ArrowLeft | Pass |
| ArrowRight | Like |
| ArrowUp | Super Like |
| Backspace | Undo |

Keyboard controls use the same swipe logic as buttons.

Repeated key events, modifier shortcuts and events
inside editable elements are ignored.

Keyboard listeners are removed when the component
unmounts.
## Pointer and touch controls

Users can drag the profile card using a mouse or
touch input.

- Left movement greater than 50 pixels triggers PASS.
- Right movement greater than 50 pixels triggers LIKE.
- Upward movement greater than 50 pixels triggers SUPER_LIKE.
- Downward and short gestures are ignored.
- Diagonal gestures use the dominant movement axis.
- Equal-axis diagonal gestures are ignored.
- Cancelled gestures and secondary pointers are ignored.

Pointer gestures use the same swipe logic as keyboard
controls and buttons.

Touch scrolling is disabled only inside the swipe card.
Scrolling remains available outside the gesture area.
## Frontend API integration

The frontend retrieves profiles and swipe history
from the Express API.

The API base URL is configured through
VITE_API_BASE_URL in client/.env.

A stable session ID is stored in localStorage.

Swipe history is loaded from MongoDB when the page
is opened or refreshed. The score and remaining
profiles are derived from the retrieved history.

The application handles loading states, HTTP errors,
network failures and cancelled requests.

Users can retry failed session requests.

## Persistent swipe and undo

Swipe actions are saved through POST /api/swipe.

Undo removes the latest action through the DELETE endpoint.

The frontend updates confirmed history only after
receiving a successful and expected server response.

Only one mutation can be pending at a time.
Buttons, keyboard controls and pointer gestures
are temporarily disabled during synchronization.

Failed requests preserve the last confirmed history.

When a mutation result is uncertain, users must reload
their history before continuing.

Refreshing the page restores the persisted history,
remaining profiles and derived score.