import { ALLOWED_MIME_TYPES, CreatePostRequestSchema, MAX_CAPTION_LENGTH, SignMediaRequestSchema } from '@lab6-hw1/contracts';
import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import type { NewEvidence, PendingPost } from '../hooks/usePosts';

interface EvidenceUploadFormProps {
  pending: PendingPost | null;
  /** Resolves once the post is saved; rejects with a message that can be shown. */
  onSubmit: (evidence: NewEvidence) => Promise<void>;
}

function describeFileProblem(file: File | undefined): string | undefined {
  if (!file) return 'Choose an image.';
  return SignMediaRequestSchema.safeParse({ mimeType: file.type, size: file.size }).error?.issues[0]?.message;
}

export function EvidenceUploadForm({ pending, onSubmit }: EvidenceUploadFormProps) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  // Blocks a second submit fired before React renders the pending state.
  const busyRef = useRef(false);
  const [errors, setErrors] = useState<{ file?: string; caption?: string }>({});
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;

    const form = event.currentTarget;
    const file = fileRef.current?.files?.[0];
    const caption = CreatePostRequestSchema.shape.caption.safeParse(captionRef.current?.value);
    const fileProblem = describeFileProblem(file);

    setResult(null);
    setErrors({ file: fileProblem, caption: caption.error?.issues[0]?.message });
    if (!file || fileProblem) {
      fileRef.current?.focus();
      return;
    }
    if (!caption.success) {
      captionRef.current?.focus();
      return;
    }

    busyRef.current = true;
    try {
      await onSubmit({ file, caption: caption.data });
      form.reset();
      setResult({ ok: true, message: 'Your evidence is published.' });
    } catch (error: unknown) {
      // The fields keep their values, so the user can submit again.
      setResult({ ok: false, message: error instanceof Error ? error.message : 'Publishing failed.' });
    } finally {
      busyRef.current = false;
    }
  }

  return (
    <form
      className="card form"
      onSubmit={handleSubmit}
      aria-labelledby={`${id}-title`}
      aria-busy={pending !== null}
      noValidate
    >
      <h2 id={`${id}-title`}>Submit evidence</h2>

      <label htmlFor={`${id}-file`}>Image</label>
      <input
        ref={fileRef}
        id={`${id}-file`}
        type="file"
        accept={ALLOWED_MIME_TYPES.join(',')}
        required
        disabled={pending !== null}
        aria-invalid={Boolean(errors.file)}
        aria-describedby={errors.file ? `${id}-file-error ${id}-file-hint` : `${id}-file-hint`}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          setErrors({ ...errors, file: file && describeFileProblem(file) });
        }}
      />
      <p id={`${id}-file-hint`} className="hint">
        JPEG, PNG or WebP, up to 5 MiB.
      </p>
      {errors.file && (
        <p id={`${id}-file-error`} className="error">
          {errors.file}
        </p>
      )}

      <label htmlFor={`${id}-caption`}>Caption</label>
      <textarea
        ref={captionRef}
        id={`${id}-caption`}
        rows={4}
        maxLength={MAX_CAPTION_LENGTH}
        required
        disabled={pending !== null}
        aria-invalid={Boolean(errors.caption)}
        aria-describedby={errors.caption && `${id}-caption-error`}
      />
      {errors.caption && (
        <p id={`${id}-caption-error`} className="error">
          {errors.caption}
        </p>
      )}

      {pending && (
        <>
          <label htmlFor={`${id}-progress`}>Upload progress</label>
          <progress id={`${id}-progress`} max={100} value={pending.progress}>
            {pending.progress}%
          </progress>
        </>
      )}
      <p role="status" className="hint">
        {pending && (pending.phase === 'uploading' ? 'Uploading the image…' : 'Saving the post…')}
        {!pending && result?.ok && result.message}
      </p>
      {result && !result.ok && (
        <p role="alert" className="error">
          {result.message}
        </p>
      )}

      {/* aria-disabled instead of disabled keeps keyboard focus on the button while it works. */}
      <button type="submit" className="primary" aria-disabled={pending !== null}>
        {pending ? 'Publishing…' : 'Publish evidence'}
      </button>
    </form>
  );
}
