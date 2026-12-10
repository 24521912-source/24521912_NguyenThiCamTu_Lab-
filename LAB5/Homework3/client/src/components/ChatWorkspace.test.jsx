import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  renderToStaticMarkup,
} from 'react-dom/server';

import { ChatProvider } from '../context/ChatContext.jsx';

import RoomSidebar from './RoomSidebar.jsx';
import MessageList from './MessageList.jsx';
import MessageComposer from './MessageComposer.jsx';

const messages = [
  {
    _id: 'message-1',
    senderUid: 'user-1',
    senderName: 'Test User',
    text: 'Hello world',
    createdAt: '2026-12-10T10:00:00Z',
  },
];

describe('Chat workspace components', () => {
  it('renders both chat rooms', () => {
    const html = renderToStaticMarkup(
      <ChatProvider>
        <RoomSidebar />
      </ChatProvider>,
    );

    expect(html).toContain('Community Appeal Hub');
    expect(html).toContain('Hen Ho Nhung Khong Yeu');
    expect(html).toContain('aria-pressed="true"');
  });

  it('renders messages from other users', () => {
    const html = renderToStaticMarkup(
      <MessageList
        messages={messages}
        status="ready"
        currentUserId="user-2"
      />,
    );

    expect(html).toContain('Hello world');
    expect(html).toContain('Test User');
  });

  it('distinguishes the current user messages', () => {
    const html = renderToStaticMarkup(
      <MessageList
        messages={messages}
        status="ready"
        currentUserId="user-1"
      />,
    );

    expect(html).toContain('own-message');
    expect(html).toContain('You');
  });

  it('renders an empty room state', () => {
    const html = renderToStaticMarkup(
      <MessageList
        messages={[]}
        status="ready"
      />,
    );

    expect(html).toContain('No messages yet');
  });

  it('renders a loading state', () => {
    const html = renderToStaticMarkup(
      <MessageList
        messages={[]}
        status="loading"
      />,
    );

    expect(html).toContain('Loading messages');
  });

  it('renders errors and retry controls', () => {
    const html = renderToStaticMarkup(
      <MessageList
        messages={[]}
        status="error"
        error="Network failure"
        onRetry={() => {}}
      />,
    );

    expect(html).toContain('Network failure');
    expect(html).toContain('Retry');
  });

  it('renders an accessible message composer', () => {
    const html = renderToStaticMarkup(
      <MessageComposer onSend={async () => {}} />,
    );

    expect(html).toContain('for="chat-message"');
    expect(html.toLowerCase()).toContain('maxlength="2000"');
    expect(html).toContain('Send message');
    expect(html).toContain('disabled');
  });
});