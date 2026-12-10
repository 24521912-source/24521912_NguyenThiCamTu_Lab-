import { useRef, useState } from 'react';

export default function MessageComposer({
  onSend,
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const pendingRef = useRef(false);

  async function submit(event) {
    event.preventDefault();

    const value = text.trim();

    if (
      pendingRef.current ||
      !value ||
      value.length > 2000
    ) {
      return;
    }

    pendingRef.current = true;
    setSending(true);
    setError('');

    try {
      await onSend(value);
      setText('');
    } catch (requestError) {
      setError(
        requestError.message ||
          'Unable to send message.',
      );
    } finally {
      pendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <form
      className="message-composer"
      onSubmit={submit}
    >
      <label htmlFor="chat-message">
        Your message
      </label>

      <textarea
        id="chat-message"
        value={text}
        onChange={(event) =>
          setText(event.target.value)
        }
        maxLength={2000}
        rows={3}
        disabled={sending}
        placeholder="Write a message..."
        required
      />

      <div className="composer-footer">
        <small>{text.length}/2000</small>

        <button
          type="submit"
          disabled={sending || !text.trim()}
        >
          {sending ? 'Sending...' : 'Send message'}
        </button>
      </div>

      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}