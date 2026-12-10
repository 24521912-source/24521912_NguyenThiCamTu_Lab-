import { useState } from 'react';

import {
  fetchRoomMessages,
  sendRoomMessage,
} from '../services/api.js';

const ROOMS = [
  {
    id: 'community-appeal-hub',
    name: 'Community Appeal Hub',
  },
  {
    id: 'hen-ho-nhung-khong-yeu',
    name: 'Hen Ho Nhung Khong Yeu',
  },
];

export default function RoomApiProbe({ user }) {
  const [roomId, setRoomId] = useState(
    ROOMS[0].id,
  );

  const [text, setText] = useState('');
  const [messages, setMessages] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  function changeRoom(event) {
    setRoomId(event.target.value);
    setMessages(null);
    setNotice('');
    setError('');
    setText('');
  }

  async function loadHistory() {
    setBusy(true);
    setNotice('');
    setError('');

    try {
      const history = await fetchRoomMessages(
        user,
        roomId,
      );

      setMessages(history);

      setNotice(
        `Loaded ${history.length} message(s).`,
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitMessage(event) {
    event.preventDefault();

    if (
      busy ||
      !text.trim() ||
      text.trim().length > 2000
    ) {
      return;
    }

    setBusy(true);
    setNotice('');
    setError('');

    try {
      const message = await sendRoomMessage(
        user,
        roomId,
        text,
      );

      setText('');
      setMessages(null);

      setNotice(
        `Message saved successfully. ID: ${message._id}`,
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="room-probe"
      aria-labelledby="room-probe-title"
    >
      <h3 id="room-probe-title">
        Protected Room API Test
      </h3>

      <p className="auth-description">
        Test authenticated message creation and room history.
      </p>

      <label htmlFor="probe-room">
        Chat room
      </label>

      <select
        id="probe-room"
        value={roomId}
        onChange={changeRoom}
        disabled={busy}
      >
        {ROOMS.map((room) => (
          <option
            key={room.id}
            value={room.id}
          >
            {room.name}
          </option>
        ))}
      </select>

      <form
        className="probe-form"
        onSubmit={submitMessage}
      >
        <label htmlFor="probe-message">
          Message
        </label>

        <textarea
          id="probe-message"
          value={text}
          onChange={(event) =>
            setText(event.target.value)
          }
          maxLength={2000}
          rows={3}
          placeholder="Write a demonstration message..."
          disabled={busy}
          required
        />

        <button
          type="submit"
          className="auth-button"
          disabled={busy || !text.trim()}
        >
          Send test message
        </button>
      </form>

      <button
        type="button"
        className="auth-button auth-button--secondary"
        onClick={loadHistory}
        disabled={busy}
      >
        Load room history
      </button>

      {busy && (
        <p role="status">
          Processing request...
        </p>
      )}

      {notice && (
        <p
          className="auth-success"
          role="status"
        >
          {notice}
        </p>
      )}

      {error && (
        <p
          className="auth-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {messages !== null && (
        <div className="probe-history">
          <h4>Room history</h4>

          {messages.length === 0 ? (
            <p className="auth-description">
              No messages in this room.
            </p>
          ) : (
            <ul className="probe-message-list">
              {messages.map((message) => (
                <li
                  key={message._id}
                  className="probe-message"
                >
                  <strong>
                    {message.senderName}
                  </strong>

                  <p>{message.text}</p>

                  <small>
                    {new Date(
                      message.createdAt,
                    ).toLocaleString()}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}