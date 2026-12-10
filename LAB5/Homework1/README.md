
# Full-Stack Interactive Swipe Deck

Lab 4 Homework 1.2 - Hen Ho Nhung Khong Yeu edition.

## Technology stack

- React and Vite
- JavaScript
- Node.js
- Express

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

## Health endpoint

    GET /api/health

The endpoint returns HTTP 200 when the Express application
is running.

## Verification commands

    npm --prefix client run lint
    npm --prefix client run build
    npm --prefix server test

## Current limitations

The frontend and backend are initialized independently.

Database persistence, swipe interactions, derived scoring
and undo operations have not been implemented yet.
