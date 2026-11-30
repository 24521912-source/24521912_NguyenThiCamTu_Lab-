
import { useState } from 'react';
import useRealtimeRoom from './hooks/useRealtimeRoom';
import useAuth from './hooks/useAuth';
import './App.css';

const ROOMS = [
    { id: 'general', name: 'General' },
    { id: 'support', name: 'Support' },
];

function isValidMessage(message, roomId) {
    return (
        message !== null &&
        typeof message === 'object' &&
        typeof message._id === 'string' &&
        message._id.trim() !== '' &&
        message.roomId === roomId &&
        typeof message.sender === 'string' &&
        message.sender.trim() !== '' &&
        typeof message.text === 'string' &&
        message.text.trim() !== ''
    );
}

export default function App() {
    const [roomId, setRoomId] = useState('general');

    const [messagesByRoom, setMessagesByRoom] = useState({
        general: [],
        support: [],
    });

    const auth = useAuth();

    function handleMessage(message) {
        if (!isValidMessage(message, roomId)) {
            return;
        }

        setMessagesByRoom((previous) => {
            const messages = previous[roomId] ?? [];

            const exists = messages.some(
                (item) => item._id === message._id,
            );

            if (exists) {
                return previous;
            }

            return {
                ...previous,
                [roomId]: [...messages, message],
            };
        });
    }

    const realtime = useRealtimeRoom(roomId, handleMessage);

    const messages = messagesByRoom[roomId] ?? [];

    const currentRoom = ROOMS.find(
        (room) => room.id === roomId,
    );

    return (
        <main className="workspace">
            <header className="workspace-header">
                <div>
                    <h1>Realtime Messaging</h1>
                    <p>Lab 5 — Exercise 2.1</p>
                </div>

                <span
                    className={`status status-${realtime.status}`}
                    role="status"
                >
                    {realtime.status}
                </span>
            </header>

            <section
                className="auth-bar"
                aria-label="Authentication"
            >
                <div>
                    <span className="muted">Authentication</span>

                    <div role="status">
                        {auth.status === 'loading'
                            ? 'Checking authentication...'
                            : auth.user
                                ? auth.user.displayName ||
                                  auth.user.email ||
                                  'Signed-in user'
                                : auth.status === 'error'
                                    ? 'Authentication unavailable'
                                    : 'Signed out'}
                    </div>
                </div>

                {auth.user ? (
                    <button
                        className="auth-button"
                        disabled={auth.busy}
                        onClick={auth.signOut}
                    >
                        Sign out
                    </button>
                ) : (
                    <button
                        className="auth-button"
                        disabled={
                            auth.busy ||
                            auth.status === 'loading' ||
                            auth.status === 'error'
                        }
                        onClick={auth.signIn}
                    >
                        Sign in with Google
                    </button>
                )}
            </section>

            {auth.error && (
                <p className="error" role="alert">
                    {auth.error}
                </p>
            )}

            {realtime.error && (
                <p className="error" role="alert">
                    {realtime.error}
                </p>
            )}

            <div className="workspace-content">
                <aside className="sidebar">
                    <h2>Rooms</h2>

                    <nav aria-label="Chat rooms">
                        {ROOMS.map((room) => (
                            <button
                                key={room.id}
                                className={
                                    room.id === roomId
                                        ? 'room-button active'
                                        : 'room-button'
                                }
                                aria-pressed={room.id === roomId}
                                onClick={() => setRoomId(room.id)}
                            >
                                {room.name}
                            </button>
                        ))}
                    </nav>
                </aside>

                <section className="chat-panel">
                    <div className="chat-header">
                        <h2># {currentRoom.name}</h2>

                        <span className="muted">
                            {messages.length} messages
                        </span>
                    </div>

                    <div
                        className="message-list"
                        role="log"
                        aria-label="Incoming messages"
                        aria-live="polite"
                    >
                        {messages.length === 0 ? (
                            <p className="empty-state">
                                No messages yet.
                            </p>
                        ) : (
                            messages.map((message) => (
                                <article
                                    className="message"
                                    key={message._id}
                                >
                                    <strong className="sender">
                                        {message.sender}
                                    </strong>

                                    <p>{message.text}</p>
                                </article>
                            ))
                        )}
                    </div>

                    <footer className="chat-footer">
                        Receive-only demo · Pusher Channels
                    </footer>
                </section>
            </div>
        </main>
    );
}
