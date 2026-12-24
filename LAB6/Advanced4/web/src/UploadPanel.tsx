import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { messageOf, request, type Session } from './api.ts';
import { z } from './zod.ts';

const mediaSchema = z.object({ id: z.uuid(), published: z.boolean() });

interface Uploaded {
  id: string;
  name: string;
  published: boolean;
  previewUrl: string;
}

export function UploadPanel({ session }: { session: Session }) {
  const input = useRef<HTMLInputElement>(null);
  const [media, setMedia] = useState<Uploaded | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const previewUrl = media?.previewUrl;

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
    return undefined;
  }, [previewUrl]);

  async function run(label: string, action: () => Promise<void>) {
    // The buttons stay focusable while busy, so a second press is ignored here.
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus(label);
    try {
      await action();
    } catch (caught) {
      setStatus('');
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  function upload(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    const name = input.current?.files?.[0]?.name ?? 'image';
    void run('Uploading…', async () => {
      const { id, published } = mediaSchema.parse(await (await request('/media', session.token, { method: 'POST', body })).json());
      const preview = await (await request(`/media/${id}`, session.token)).blob();
      setMedia({ id, name, published, previewUrl: URL.createObjectURL(preview) });
      setStatus(`${name} was accepted. Only you can see it.`);
    });
  }

  function publish(target: Uploaded) {
    if (target.published) return;
    void run('Publishing…', async () => {
      const { published } = mediaSchema.parse(await (await request(`/media/${target.id}/publish`, session.token, { method: 'POST' })).json());
      setMedia({ ...target, published });
      setStatus(`${target.name} is published to all signed-in users.`);
    });
  }

  return (
    <section className="panel" aria-labelledby="upload-title">
      <h2 id="upload-title">Upload an image</h2>
      {session.role === 'editor' ? (
        <form onSubmit={upload}>
          <label htmlFor="file">Image file</label>
          <input
            ref={input}
            id="file"
            name="file"
            type="file"
            accept="image/jpeg,image/png"
            required
            aria-invalid={error !== ''}
            aria-describedby="file-hint upload-error"
          />
          <p id="file-hint" className="hint">
            JPEG or PNG, up to 2 MiB. The server checks the content of the file, not its name.
          </p>
          <p id="upload-error" className="error" role="alert">
            {error}
          </p>
          <div className="actions">
            <button type="submit" aria-disabled={busy}>
              Upload
            </button>
          </div>
        </form>
      ) : (
        <p>Your role can read published media but cannot upload.</p>
      )}
      <p role="status">{status}</p>
      {media && (
        <figure>
          <img src={media.previewUrl} alt={`Preview of ${media.name}`} />
          <figcaption>
            {media.name}: {media.published ? 'published' : 'private'}
          </figcaption>
          {/* The button stays after publishing, because removing it would drop the keyboard focus. */}
          <button type="button" className="secondary" aria-disabled={busy || media.published} onClick={() => publish(media)}>
            {media.published ? 'Published' : 'Publish'}
          </button>
        </figure>
      )}
    </section>
  );
}
