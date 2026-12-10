# Homework 3 - Multi-Room Real-Time Chat

## Overview

This project is a full-stack real-time chat application that allows authenticated users to communicate across two separate chat rooms. It combines Firebase Authentication, MongoDB, Pusher Channels, and React to provide secure messaging and real-time synchronization.

## Live Demo

- Frontend: YOUR_FRONTEND_VERCEL_URL
- Backend: https://homework3-api.vercel.app
- Health Check: https://homework3-api.vercel.app/api/health

## Features

- Google Sign-In using Firebase Authentication.
- Firebase ID token verification on protected API endpoints.
- Two independent chat rooms.
- Persistent message history using MongoDB.
- Real-time messaging through Pusher private channels.
- MongoDB Change Streams for local event broadcasting.
- MongoDB Atlas Database Triggers for production broadcasting.
- Pure reducer-based chat state management.
- Separate state and dispatch contexts.
- Duplicate message prevention.
- Chronological message ordering.
- Automatic history synchronization after reconnection.
- Subscription cleanup when switching rooms or signing out.
- Responsive and keyboard-accessible chat interface.

## Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | Firebase Authentication, Firebase Admin |
| Real-Time Communication | Pusher Channels |
| State Management | React Context, useReducer |
| Local Infrastructure | Docker Compose |
| Frontend Testing | Vitest |
| Backend Testing | Node.js Test Runner, Supertest |
| Deployment | Vercel, MongoDB Atlas |

## Architecture

### Local Environment

```mermaid
flowchart TD
    A[React Client] --> B[Express API]
    A --> C[Firebase Authentication]
    B --> D[Firebase Admin]
    B --> E[MongoDB Replica Set]
    E --> F[Change Stream Watcher]
    F --> G[Pusher Channels]
    G --> A
```

### Production Environment

```mermaid
flowchart TD
    A[React Client on Vercel] --> B[Express API on Vercel]
    A --> C[Firebase Authentication]
    B --> D[Firebase Admin]
    B --> E[MongoDB Atlas]
    E --> F[Atlas Database Trigger]
    F --> G[Pusher Channels]
    G --> A
```

## Chat Rooms

| Room | Room ID |
| --- | --- |
| Community Appeal Hub | community-appeal-hub |
| Hen Ho Nhung Khong Yeu | hen-ho-nhung-khong-yeu |

Each room maintains independent message history and uses its own private Pusher channel.

## Project Structure

```text
Homework3/
├── client/
│   ├── src/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── reducers/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── server/
│   ├── middleware/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── models/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── test/
│   ├── .env.example
│   ├── app.js
│   └── package.json
├── compose.yaml
├── Project_rules.md
├── TASK_DECOMPOSITION.md
├── AI_FAILURE_AUDIT.md
└── README.md
```

## Prerequisites

- Node.js
- npm
- Docker Desktop
- Git
- Firebase project with Google Authentication enabled
- Pusher Channels application
- MongoDB Atlas account for production deployment

## Local Installation

### 1. Install dependencies

From the Homework3 directory:

```bash
npm ci --prefix server
npm ci --prefix client
```

### 2. Configure environment variables

Copy each `.env.example` file to `.env` and provide the required configuration.

Backend configuration includes:

- MongoDB connection string
- Firebase project ID
- Firebase service account credentials
- Pusher application credentials
- Server host and port

Frontend configuration includes:

- API base URL
- Firebase web application configuration
- Pusher public key and cluster

Private credentials must never be committed to Git or exposed through frontend environment variables.

### 3. Start MongoDB

```bash
docker compose up -d
```

Verify that the MongoDB replica set is initialized and available before starting the backend.

### 4. Start the backend

```bash
cd server
npm run dev
```

Backend URL:

http://127.0.0.1:3005

### 5. Start the frontend

Open another terminal:

```bash
cd client
npm run dev
```

Frontend URL:

http://localhost:5175

## API Endpoints

| Method | Endpoint | Authentication |
| --- | --- | --- |
| GET | /api/health | No |
| GET | /api/auth/me | Yes |
| GET | /api/rooms | Yes |
| GET | /api/rooms/:roomId/messages | Yes |
| POST | /api/rooms/:roomId/messages | Yes |
| POST | /api/pusher/auth | Yes |

Protected endpoints require a valid Firebase ID token.

```http
Authorization: Bearer FIREBASE_ID_TOKEN
```

Example message request:

```json
{
  "text": "Hello everyone!"
}
```

## Real-Time Message Flow

1. An authenticated user submits a message.
2. The backend verifies the Firebase ID token.
3. The backend validates the room and message content.
4. The message is inserted into MongoDB.
5. A MongoDB Change Stream or Atlas Database Trigger detects the insertion.
6. Pusher broadcasts the message to the matching private room channel.
7. Subscribed clients receive the event.
8. The chat reducer updates the corresponding room state and prevents duplicate messages.

## Testing

### Backend

```bash
cd server
npm run lint
npm test
```

### Frontend

```bash
cd client
npm run lint
npm test
npm run build
```

The automated test suites cover authentication, room authorization, message validation, event routing, subscription cleanup, reducer behavior, duplicate prevention, and component rendering.

Manual verification includes:

- Google Sign-In and sign-out.
- Real-time communication between two browser sessions.
- Room isolation.
- Message persistence after refreshing the page.
- Reconnection and history synchronization.
- Responsive layouts at 375px, 768px, and 1280px.

## Deployment

The production application uses two Vercel projects:

- Client: Vite frontend.
- Server: Express serverless backend.

The frontend forwards API requests to the backend using Vercel rewrites.

MongoDB Atlas provides persistent storage. A database trigger monitors message insertions and publishes events to Pusher private channels.

Firebase Authorized Domains must include the production frontend domain.

Pusher credentials and Firebase service account credentials are stored securely in the corresponding deployment environments.

## Security

- Protected API endpoints require Firebase authentication.
- Sender identity is derived from the verified token.
- Private channel subscriptions require authorization.
- Unknown room IDs are rejected.
- Message content is validated on the server.
- Sensitive credentials are excluded from version control.
- Private Pusher credentials remain on the server side.

## Known Limitations

- The application provides two predefined chat rooms.
- Message history recovery is limited by the API history limit.
- Real-time delivery depends on external service availability.
- Exactly-once event delivery is not guaranteed.
- Production functionality depends on correctly configured Atlas Triggers.

## Development Process

The project is divided into twelve implementation tasks. Each task is tracked in TASK_DECOMPOSITION.md and committed using Conventional Commits.

Project-specific development requirements are documented in Project_rules.md.

AI-generated implementation issues and their resolutions are recorded in AI_FAILURE_AUDIT.md.