
# Lab 5 — Exercise 2.1

## Killing the Slide 16 WebSocket Leak & Firebase v10+

This exercise implements a small real-time messaging workspace using
React, Pusher Channels and Firebase Authentication.

The main goal is to prevent unnecessary WebSocket reconnections
when incoming messages update React state.

## Technologies

- React 19
- Vite
- Pusher Channels
- Firebase Modular SDK
- Vitest
- React Testing Library
- ESLint

## Features

- Real-time message subscriptions.
- General and Support rooms.
- Independent message state for each room.
- Duplicate message prevention.
- WebSocket connection status.
- Google sign-in and sign-out.
- Connection and authentication error handling.
- Accessible and responsive interface.

## Installation

Install the dependencies:

    npm ci

Create a local environment file:

    Copy-Item .env.example .env

Configure the public Pusher and Firebase web application values
in the local environment file.

Enable Google Authentication and authorize localhost
in the Firebase Console.

Start the development server:

    npm run dev

## WebSocket Lifecycle

The reusable useRealtimeRoom hook subscribes to room-${roomId}
and listens for the chat-message event.

The connection effect depends only on roomId.

Incoming messages update React state without restarting
the connection effect.

A ref and a layout effect keep the latest message callback
available without creating unnecessary reconnections.

When switching rooms or unmounting, the hook:

1. Marks the previous subscription as inactive.
2. Removes channel event handlers.
3. Unsubscribes from the previous channel.
4. Removes connection event handlers.
5. Disconnects the Pusher client.

React Strict Mode may run an additional setup and cleanup
cycle during development. This should not leave duplicate
active connections.

## Message Contract

Channel: room-general or room-support

Event: chat-message

Example payload:

    {
        "_id": "message-1",
        "roomId": "general",
        "sender": "Test Publisher",
        "text": "Hello from Pusher."
    }

Each message must have a unique identifier and belong
to the active room.

## Firebase Authentication

The application uses the Firebase modular API:

- initializeApp
- getApps
- getAuth
- GoogleAuthProvider
- signInWithPopup
- onAuthStateChanged
- signOut

Authentication listeners are removed during component cleanup.

## Security

Local environment files are excluded from Git.

VITE_ variables contain public client configuration and
must never contain server-side secrets.

Public Pusher channels are used for demonstration purposes.
They are not private messaging channels.

## Verification

Run the automated tests:

    npm run test -- --run

Run ESLint:

    npm run lint

Build the application:

    npm run build

Automated tests cover message delivery, connection lifecycle,
room switching, stale callbacks, authentication and cleanup.

Actual live verification results are recorded in VERIFICATION.md.

## Limitations

This is a receive-only frontend demonstration.

Messages are stored in memory and are not persisted
after refreshing the application.

A complete messaging backend, MongoDB Change Streams
and server-side token verification are outside the scope
of this exercise.

## Project Documentation

- Project_rules.md
- TASK_DECOMPOSITION.md
- AI_FAILURE_AUDIT.md
- VERIFICATION.md
