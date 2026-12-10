import { useState } from 'react';

import {
  ChatProvider,
  useChatState,
  useChatDispatch,
  useActiveRoom,
} from '../context/ChatContext.jsx';

import {
  CHAT_ACTIONS as A,
} from '../reducers/chatReducer.js';

import {
  ROOMS,
} from '../constants/rooms.js';

import {
  fetchRoomMessages,
  sendRoomMessage,
} from '../services/api.js';

function RoomApiContent({ user }) {
  const { activeRoomId } = useChatState();
  const room = useActiveRoom();
  const dispatch = useChatDispatch();

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  function changeRoom(event) {
    dispatch({
      type: A.SELECT_ROOM,
      roomId: event.target.value,
    });

    setText('');
    setNotice('');
    setError('');
  }

  async function loadHistory() {
    const roomId = activeRoomId;
    const requestId = crypto.randomUUID();

    setBusy(true);
    setNotice('');
    setError('');

    dispatch({
      type: A.HISTORY_STARTED,
      roomId,
      requestId,
    });

    try {
      const messages = await fetchRoomMessages(
        user,
        roomId,
      );

      dispatch({
        type: A.HISTORY_SUCCEEDED,
        roomId,
        requestId,
        messages,
      });

      setNotice(
        `Loaded ${messages.length} message(s).`,
      );
    } catch (requestError) {
      dispatch({
        type: A.HISTORY_FAILED,
        roomId,
        requestId,
        error: requestError.message,
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitMessage(event) {
    event.preventDefault();

    if (busy || !text.trim()) {
      return;
    }

    setBusy(true);
    setNotice('');
    setError('');

    try {
      const message = await sendRoomMessage(
        user,
        activeRoomId,
        text,
      );

      dispatch({
        type: A.MESSAGE_RECEIVED,
        message,
      });

      setText('');
      setNotice('Message saved successfully.');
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

      <label htmlFor="probe-room">
        Chat room
      </label>

      <select
        id="probe-room"
        value={activeRoomId}
        onChange={changeRoom}
        disabled={busy}
      >
        {ROOMS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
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
        <p role="status">Processing request...</p>
      )}

      {notice && (
        <p className="auth-success" role="status">
          {notice}
        </p>
      )}

      {(error || room.error) && (
        <p className="auth-error" role="alert">
          {error || room.error}
        </p>
      )}

      <div className="probe-history">
        <h4>Room history</h4>

        {room.status === 'idle' &&
          room.messages.length === 0 && (
            <p>Load history to view previous messages.</p>
          )}

        {room.status === 'ready' &&
          room.messages.length === 0 && (
            <p>No messages in this room.</p>
          )}

        <ul className="probe-message-list">
          {room.messages.map((message) => (
            <li
              key={message._id}
              className="probe-message"
            >
              <strong>{message.senderName}</strong>
              <p>{message.text}</p>

              <small>
                {new Date(
                  message.createdAt,
                ).toLocaleString()}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function RoomApiProbe({ user }) {
  return (
    <ChatProvider key={user.uid}>
      <RoomApiContent user={user} />
    </ChatProvider>
  );
}