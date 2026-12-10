import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  renderToStaticMarkup,
} from 'react-dom/server';

import {
  ChatProvider,
  useChatState,
  useChatDispatch,
  useActiveRoom,
} from './ChatContext.jsx';

function Consumer() {
  const state = useChatState();
  const dispatch = useChatDispatch();
  const room = useActiveRoom();

  return (
    <div>
      <p>{state.activeRoomId}</p>
      <p>{room.messages.length} messages</p>
      <p>{typeof dispatch}</p>
    </div>
  );
}

describe('ChatContext', () => {
  it('provides state and dispatch to consumers', () => {
    const html = renderToStaticMarkup(
      <ChatProvider>
        <Consumer />
      </ChatProvider>,
    );

    expect(html).toContain(
      'community-appeal-hub',
    );

    expect(html).toContain('0 messages');
    expect(html).toContain('function');
  });

  it('requires consumers to have a provider', () => {
    expect(() =>
      renderToStaticMarkup(<Consumer />),
    ).toThrow('useChatState requires ChatProvider.');
  });
});