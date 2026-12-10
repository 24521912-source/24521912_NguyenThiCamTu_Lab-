import { ROOMS } from '../constants/rooms.js';

import {
  useChatState,
  useChatDispatch,
} from '../context/ChatContext.jsx';

import {
  CHAT_ACTIONS,
} from '../reducers/chatReducer.js';

export default function RoomSidebar() {
  const { activeRoomId } = useChatState();
  const dispatch = useChatDispatch();

  return (
    <aside className="chat-sidebar">
      <h2>Chat rooms</h2>

      <nav aria-label="Chat rooms">
        {ROOMS.map((room) => (
          <button
            key={room.id}
            type="button"
            className="room-button"
            aria-pressed={activeRoomId === room.id}
            onClick={() =>
              dispatch({
                type: CHAT_ACTIONS.SELECT_ROOM,
                roomId: room.id,
              })
            }
          >
            <strong>{room.name}</strong>
            <span>{room.description}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}