import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { createPost } from '../../services/postsApi';
import type { Post } from '../feed/post.schema';
import { ACCEPTED_MEDIA_TYPES, validateUpload } from './upload.schema';
import type { UploadErrors } from './upload.schema';

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'success' }
  | { kind: 'error'; message: string };

interface PostComposerProps {
  onPosted: (post: Post) => void;
  submitPost?: (formData: FormData) => Promise<Post>;
}

export function PostComposer({ onPosted, submitPost = createPost }: PostComposerProps) {
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const [errors, setErrors] = useState<UploadErrors>({});
  // Synchronous guard: a second submit can fire before the disabled state renders.
  const pendingRef = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;

    const form = event.currentTarget;
    const payload = new FormData(form);
    const validation = validateUpload(payload);

    if (!validation.success) {
      setErrors(validation.errors);
      setState({ kind: 'idle' });
      return;
    }

    payload.set('caption', validation.data.caption);
    setErrors({});
    pendingRef.current = true;
    setState({ kind: 'pending' });

    try {
      const post = await submitPost(payload);
      onPosted(post);
      form.reset();
      setState({ kind: 'success' });
    } catch (reason: unknown) {
      setState({
        kind: 'error',
        message: reason instanceof Error ? reason.message : 'The post could not be published.',
      });
    } finally {
      pendingRef.current = false;
    }
  }

  const pending = state.kind === 'pending';

  return (
    <section className="composer" aria-labelledby="composer-heading">
      <h2 id="composer-heading" className="section-title">
        Share a post
      </h2>

      <form className="composer__form" onSubmit={handleSubmit} noValidate aria-busy={pending}>
        <div className="field">
          <label htmlFor="post-caption">Caption</label>
          <textarea
            id="post-caption"
            name="caption"
            rows={3}
            aria-invalid={errors.caption ? true : undefined}
            aria-describedby={errors.caption ? 'post-caption-error' : undefined}
          />
          {errors.caption && (
            <p id="post-caption-error" className="field__error">
              {errors.caption}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="post-media">Image</label>
          <input
            id="post-media"
            name="media"
            type="file"
            accept={ACCEPTED_MEDIA_TYPES.join(',')}
            aria-invalid={errors.media ? true : undefined}
            aria-describedby={errors.media ? 'post-media-hint post-media-error' : 'post-media-hint'}
          />
          <p id="post-media-hint" className="field__hint">
            PNG, JPEG, GIF or WebP, up to 5 MB.
          </p>
          {errors.media && (
            <p id="post-media-error" className="field__error">
              {errors.media}
            </p>
          )}
        </div>

        <button type="submit" disabled={pending}>
          {pending ? 'Publishing…' : 'Publish post'}
        </button>

        <div className="composer__feedback">
          {state.kind === 'success' && <p role="status">Post published.</p>}
          {state.kind === 'error' && (
            <p role="alert" className="field__error">
              {state.message}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
