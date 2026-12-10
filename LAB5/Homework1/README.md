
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

## Current limitations

The database connection, data models and profile retrieval
endpoint are implemented.

Swipe creation, persistent undo, frontend interactions and
derived scoring have not been implemented yet.