
# Full-Stack Interactive Swipe Deck

Lab 4 Homework 1.2 - Hen Ho Nhung Khong Yeu edition.

## Overview

This project is an interactive card-swipe application
that supports buttons, keyboard controls and pointer
gestures.

Users can interact with fictional profiles, undo their
latest actions and view a score calculated from their
swipe history.

Swipe history is stored in MongoDB and restored when
the application is refreshed.

## Features

- Responsive profile card interface.
- Button, keyboard and pointer swipe controls.
- Immutable swipe history.
- Last-In, First-Out undo.
- Asymmetric derived scoring.
- Persistent swipe history using MongoDB.
- Session restoration after page reload.
- Duplicate action prevention.
- Serialized mutation requests.
- Loading, error and empty deck states.
- Accessible controls and visible keyboard focus.

## Technology stack

### Frontend

- React
- JavaScript
- Vite
- CSS
- Vitest
- React Testing Library
- jsdom

### Backend

- Node.js
- Express 5
- Mongoose 8
- MongoDB 8
- Node.js Test Runner

## Prerequisites

- Node.js 24
- npm
- Git
- A running MongoDB instance

The development environment uses Windows, PowerShell
and Docker Desktop.

## Project structure

    Homework1/
    ├── client/
    │   ├── src/
    │   │   ├── api/
    │   │   ├── components/
    │   │   ├── features/swipe/
    │   │   ├── hooks/
    │   │   ├── App.jsx
    │   │   └── index.css
    │   ├── .env.example
    │   └── package.json
    ├── server/
    │   ├── src/
    │   │   ├── config/
    │   │   ├── controllers/
    │   │   ├── models/
    │   │   ├── routes/
    │   │   ├── scripts/
    │   │   ├── services/
    │   │   ├── app.js
    │   │   └── index.js
    │   ├── tests/
    │   ├── .env.example
    │   └── package.json
    ├── Project_rules.md
    ├── TASK_DECOMPOSITION.md
    ├── AI_FAILURE_AUDIT.md
    ├── TESTING.md
    └── README.md

## Installation

Run the following commands from the project root:

    npm --prefix client ci
    npm --prefix server ci

## Environment configuration

Create local environment files from the provided
examples if they do not already exist.

    Copy-Item client/.env.example client/.env
    Copy-Item server/.env.example server/.env

Frontend environment:

    VITE_API_BASE_URL=http://127.0.0.1:3001

Backend environment:

    PORT=3001
    CLIENT_ORIGIN=http://localhost:5173
    MONGODB_URI=mongodb://127.0.0.1:27018/swipe_deck_homework12

The local development environment uses MongoDB through
Docker Desktop with host port 27018.

Adjust MONGODB_URI to match the available MongoDB
instance.

Local environment files must not be committed.

## Database setup

Start MongoDB before running the backend.

Seed the fictional profiles:

    npm --prefix server run seed

The seed script is safe to run multiple times without
creating duplicate seed profiles.

## Running the application

Open two separate terminals at the project root.

Terminal 1 - Backend:

    npm --prefix server run dev

Terminal 2 - Frontend:

    npm --prefix client run dev

Frontend:

    http://localhost:5173

Backend:

    http://127.0.0.1:3001

Health endpoint:

    http://127.0.0.1:3001/api/health

## Swipe controls

| Action | Keyboard | Pointer | Score |
| --- | --- | --- | ---: |
| Pass | ArrowLeft | Drag left | -5 |
| Like | ArrowRight | Drag right | +10 |
| Super Like | ArrowUp | Drag up | -5 |
| Undo | Backspace | Undo button | Reversed contribution |

The original lecture scoring rule is preserved.
LIKE adds 10 points, while every other swipe action
subtracts 5 points.

All swipe actions can also be performed using buttons.

## Pointer gesture policy

A swipe requires movement greater than 50 pixels.

Diagonal gestures use the dominant movement axis.
Equal-axis diagonal gestures are ignored.

Downward gestures, short movements, cancelled gestures
and secondary pointers do not create swipe actions.

Touch scrolling is disabled only inside the profile
card to support upward gestures.

## State management

Swipe history is the source of truth for the score
and remaining profiles.

New actions are appended using immutable array updates.

The score is calculated directly from history using
reduce(). It is not maintained as a separate state.

Undo removes the latest action using slice(0, -1).

The corresponding profile becomes available again
and its score contribution is automatically reversed.

## Data models

### Profile

Stores fictional profile information.

Main fields:

- profileId
- name
- age
- occupation
- bio
- interests
- displayOrder

### Swipe

Stores individual swipe actions.

Main fields:

- actionId
- sessionId
- profileId
- action
- sequence

Unique indexes prevent duplicate action IDs,
duplicate profile swipes within a session and
duplicate sequence numbers within a session.

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/health | Check server availability |
| GET | /api/profiles | Retrieve available profiles |
| POST | /api/swipe | Create a swipe action |
| GET | /api/swipes/:sessionId | Retrieve session history |
| DELETE | /api/swipes/:sessionId/latest/:actionId | Undo the latest action |

### Example swipe request

    {
      "actionId": "action-001",
      "sessionId": "session-001",
      "profileId": "profile-001",
      "action": "LIKE"
    }

The server validates the request and assigns the
sequence number automatically.

A successful creation returns HTTP 201.

Invalid requests return appropriate HTTP error
responses.

## Persistence and synchronization

The browser stores a stable session ID in localStorage.

Profiles and swipe history are retrieved from the
backend when the application starts.

The frontend updates its confirmed history only
after receiving a successful and expected API response.

Only one mutation can be pending at a time.

The backend serializes operations belonging to the
same session within a single Express process.

Failed or uncertain mutation requests preserve the
last confirmed frontend history.

Users must reload their history before continuing
after an uncertain mutation result.

## Testing

Configure the MongoDB test connection in PowerShell:

    $env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27018/swipe_deck_homework12_test"

Run all frontend tests:

    npm --prefix client test

Run all backend tests:

    npm --prefix server test

Run backend integration tests:

    npm --prefix server run test:integration

Run static analysis and production build:

    npm --prefix client run lint
    npm --prefix client run build

Backend integration tests use a separate test
database and unique test records.

Frontend integration tests simulate API responses.

Actual verification results are recorded in TESTING.md.

## Windows compatibility

The frontend uses the Rollup WebAssembly package
because Windows Application Control blocked the
native Rollup binary in the development environment.

The dependency and override version specifiers
must remain consistent.

## Known limitations

- Session identifiers are not authentication credentials.
- Cross-tab synchronization is not automatic.
- The session queue is local to a single Express process.
- Multi-instance deployment requires additional concurrency control.
- The backend validates profile existence but does not enforce deck display order.
- Browser-level verification is performed manually.
- The application is intended for coursework and local development.

## Development documentation

- Project_rules.md: Project scope and working rules.
- TASK_DECOMPOSITION.md: Implementation tasks and acceptance criteria.
- AI_FAILURE_AUDIT.md: Student-authored records of actual AI-related issues.
- TESTING.md: Automated and manual verification results.
