import {
  useCallback,
  useEffect,
  useState,
} from 'react';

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
  useRoomRealtime,
} from '../hooks/useRoomRealtime.js';

import { ROOMS } from '../constants/rooms.js';

import {
  fetchRoomMessages,
  sendRoomMessage,
} from '../services/api.js';

import RoomSidebar from './RoomSidebar.jsx';
import MessageList from './MessageList.jsx';
import MessageComposer from './MessageComposer.jsx';

import './chat.css';

function WorkspaceContent({ user }) {
  const { activeRoomId } = useChatState();
  const room = useActiveRoom();
  const dispatch = useChatDispatch();

  const [reload, setReload] = useState(0);

  const roomInfo = ROOMS.find(
    (item) => item.id === activeRoomId,
  );

  const syncHistory = useCallback(() => {
    setReload((value) => value + 1);
  }, []);

  const realtimeStatus = useRoomRealtime({
    user,
    roomId: activeRoomId,
    dispatch,
    onSync: syncHistory,
  });

  useEffect(() => {
    const controller = new AbortController();
    const requestId = crypto.randomUUID();
    const roomId = activeRoomId;

    dispatch({
      type: A.HISTORY_STARTED,
      roomId,
      requestId,
    });

    async function loadHistory() {
      try {
        const messages = await fetchRoomMessages(
          user,
          roomId,
          { signal: controller.signal },
        );

        if (controller.signal.aborted) {
          return;
        }

        dispatch({
          type: A.HISTORY_SUCCEEDED,
          roomId,
          requestId,
          messages,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        dispatch({
          type: A.HISTORY_FAILED,
          roomId,
          requestId,
          error: error.message,
        });
      }
    }

    void loadHistory();

    return () => controller.abort();
  }, [activeRoomId, user, dispatch, reload]);

  async function handleSend(text) {
    const message = await sendRoomMessage(
      user,
      activeRoomId,
      text,
    );

    dispatch({
      type: A.MESSAGE_RECEIVED,
      message,
    });
  }

  const live = realtimeStatus === 'live';

  return (
    <section
      className="chat-workspace"
      aria-label="Chat workspace"
    >
      <RoomSidebar />

      <main className="chat-main">
        <header className="chat-header">
          <h2>{roomInfo.name}</h2>
          <p>{roomInfo.description}</p>

          <p
            role="status"
            style={{
              color: live ? '#86efac' : '#fde68a',
              marginTop: '8px',
              fontSize: '0.85rem',
            }}
          >
            {live
              ? '● Live connection'
              : `● Realtime: ${realtimeStatus}`}
          </p>
        </header>

        <MessageList
          messages={room.messages}
          status={room.status}
          error={room.error}
          currentUserId={user.uid}
          onRetry={syncHistory}
        />

        <MessageComposer
          key={activeRoomId}
          onSend={handleSend}
        />
      </main>
    </section>
  );
}

export default function ChatWorkspace({ user }) {
  return (
    <ChatProvider key={user.uid}>
      <WorkspaceContent user={user} />
    </ChatProvider>
  );
}