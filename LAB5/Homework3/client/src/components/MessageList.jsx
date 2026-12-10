import { useEffect, useRef } from 'react';

export default function MessageList({
  messages,
  status,
  error,
  currentUserId,
  onRetry,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({
      block: 'end',
    });
  }, [messages]);

  return (
    <div
      className="message-list"
      role="log"
      aria-label="Chat messages"
      aria-live="polite"
      tabIndex={0}
    >
      {status === 'loading' && (
        <p role="status">Loading messages...</p>
      )}

      {status === 'error' && (
        <div className="chat-error" role="alert">
          <p>{error}</p>

          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {status === 'ready' &&
        messages.length === 0 && (
          <p className="empty-chat">
            No messages yet. Start the conversation!
          </p>
        )}

      {messages.map((message) => {
        const own =
          message.senderUid === currentUserId;

        return (
          <article
            key={message._id}
            className={
              own
                ? 'chat-message own-message'
                : 'chat-message'
            }
          >
            <strong>
              {own ? 'You' : message.senderName}
            </strong>

            <p>{message.text}</p>

            <time dateTime={message.createdAt}>
              {new Date(
                message.createdAt,
              ).toLocaleString()}
            </time>
          </article>
        );
      })}

      <div ref={bottomRef} aria-hidden="true" />
    </div>
  );
}