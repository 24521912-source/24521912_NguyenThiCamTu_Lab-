import { startTransition, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { MAX_CONTENT_LENGTH, PostPayloadSchema } from '../../shared/post.schema.ts';

/** `onSubmit` rejects only when the post could not even be recorded for sending. */
export function PostComposer({ onSubmit }: { onSubmit: (content: string) => Promise<void> }) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const textarea = textareaRef.current;
    // Taking the text empties the field at once. The second half of a double click finds
    // nothing to send, while a newly typed post can be sent without waiting.
    if (!textarea?.value.trim()) {
      textarea?.focus();
      return;
    }

    const text = textarea.value;
    const parsed = PostPayloadSchema.safeParse({ content: text });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'This post is not valid.');
      return;
    }

    textarea.value = '';
    setError(null);
    startTransition(async () => {
      try {
        await onSubmit(parsed.data.content);
      } catch {
        setError('This post could not be saved on this device, so it was not sent. Try again.');
        if (!textarea.value) textarea.value = text;
      }
    });
  }

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate>
      <label htmlFor="composer">New post</label>
      <textarea
        id="composer"
        ref={textareaRef}
        rows={3}
        maxLength={MAX_CONTENT_LENGTH}
        aria-invalid={error !== null}
        aria-describedby="composer-hint"
      />
      <p id="composer-hint" className="hint">
        Up to {MAX_CONTENT_LENGTH} characters.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary">
          Post
        </button>
      </div>
    </form>
  );
}
