import {
  createContext,
  useContext,
  useReducer,
} from 'react';

import {
  chatReducer,
  createInitialChatState,
} from '../reducers/chatReducer.js';

const ChatStateContext = createContext(null);
const ChatDispatchContext = createContext(null);

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(
    chatReducer,
    undefined,
    createInitialChatState,
  );

  return (
    <ChatDispatchContext.Provider value={dispatch}>
      <ChatStateContext.Provider value={state}>
        {children}
      </ChatStateContext.Provider>
    </ChatDispatchContext.Provider>
  );
}

export function useChatState() {
  const state = useContext(ChatStateContext);

  if (state === null) {
    throw new Error(
      'useChatState requires ChatProvider.',
    );
  }

  return state;
}

export function useChatDispatch() {
  const dispatch = useContext(
    ChatDispatchContext,
  );

  if (dispatch === null) {
    throw new Error(
      'useChatDispatch requires ChatProvider.',
    );
  }

  return dispatch;
}

export function useActiveRoom() {
  const state = useChatState();

  return state.rooms[state.activeRoomId];
}