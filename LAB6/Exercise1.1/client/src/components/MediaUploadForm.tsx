import { useId, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { ALLOWED_MIME_TYPES, validateMediaFile } from '../schemas/media';
import { uploadMedia } from '../services/mediaUpload';
import { createPost } from '../services/posts';

export const MAX_CAPTION_LENGTH = 500;

type UploadState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'saving' }
  | { status: 'success'; mediaUrl: string }
  | { status: 'error'; message: string };

export function MediaUploadForm() {
  const titleId = useId();
  const fileId = useId();
  const captionId = useId();
  const hintId = useId();
  const progressId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const [state, setState] = useState<UploadState>({ status: 'idle' });

  const uploading = state.status === 'uploading' || state.status === 'saving';

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    const invalid = file ? validateMediaFile(file) : null;

    if (invalid) {
      event.currentTarget.value = '';
      setState({ status: 'error', message: invalid });
    } else {
      setState({ status: 'idle' });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The ref blocks a second submit fired before React re-renders the disabled button.
    if (submittingRef.current) return;

    const form = event.currentTarget;
    const file = fileInputRef.current?.files?.[0];
    const caption = String(new FormData(form).get('caption') ?? '').trim();

    if (!file) {
      setState({ status: 'error', message: 'Choose an image to upload.' });
      return;
    }
    const invalid = validateMediaFile(file);
    if (invalid) {
      setState({ status: 'error', message: invalid });
      return;
    }
    if (!caption) {
      setState({ status: 'error', message: 'Write a caption for your image.' });
      return;
    }

    submittingRef.current = true;
    setState({ status: 'uploading', progress: 0 });

    try {
      const mediaUrl = await uploadMedia(file, (progress) => setState({ status: 'uploading', progress }));
      // Reached only after storage accepted the PUT, so failed uploads never create posts.
      setState({ status: 'saving' });
      const post = await createPost(caption, mediaUrl);
      form.reset();
      setState({ status: 'success', mediaUrl: post.mediaUrl });
    } catch (error: unknown) {
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : 'The upload failed. Please try again.',
      });
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} aria-labelledby={titleId} aria-busy={uploading} noValidate>
      <h2 id={titleId}>Upload an image</h2>

      <label htmlFor={fileId}>Image</label>
      <input
        ref={fileInputRef}
        id={fileId}
        name="media"
        type="file"
        accept={ALLOWED_MIME_TYPES.join(',')}
        aria-describedby={hintId}
        onChange={handleFileChange}
        disabled={uploading}
        required
      />
      <p id={hintId} className="hint">
        JPEG, PNG or WebP, up to 5 MiB.
      </p>

      <label htmlFor={captionId}>Caption</label>
      <textarea id={captionId} name="caption" rows={3} maxLength={MAX_CAPTION_LENGTH} disabled={uploading} required />

      {state.status === 'uploading' && (
        <div className="progress">
          <label htmlFor={progressId}>Upload progress</label>
          <progress id={progressId} max={100} value={Math.round(state.progress * 100)}>
            {Math.round(state.progress * 100)}%
          </progress>
        </div>
      )}

      <div role="status" aria-live="polite" className="message">
        {state.status === 'uploading' && 'Uploading image…'}
        {state.status === 'saving' && 'Saving post…'}
        {state.status === 'success' && (
          <>
            Post published.{' '}
            <a href={state.mediaUrl} target="_blank" rel="noreferrer">
              View image
            </a>
          </>
        )}
      </div>

      {state.status === 'error' && (
        <p className="message message--error" role="alert">
          {state.message}
        </p>
      )}

      <button type="submit" disabled={uploading}>
        {uploading ? 'Uploading…' : 'Upload'}
      </button>
    </form>
  );
}
