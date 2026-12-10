import { useEffect, useState } from 'react';

import {
  ChatProvider,
  useChatState,
  useChatDispatch,
  useActiveRoom,
} from '../context/ChatContext.jsx';

import {
  CHAT_ACTIONS as A,
} from '../reducers/chatReducer.js';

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
        </header>

        <MessageList
          messages={room.messages}
          status={room.status}
          error={room.error}
          currentUserId={user.uid}
          onRetry={() =>
            setReload((value) => value + 1)
          }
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