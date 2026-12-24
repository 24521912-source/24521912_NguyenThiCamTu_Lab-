import { memo, startTransition, useEffect, useRef, useState, type SubmitEvent } from 'react';
import { API, messageOf, type Session } from './api.ts';
import { metrics } from './metrics.ts';
import { readTokens } from './stream/streamClient.ts';
import { createTokenBatcher } from './stream/tokenBatcher.ts';

type Mode = 'batched' | 'baseline';

const Paragraph = memo(({ text }: { text: string }) => <p>{text}</p>);
Paragraph.displayName = 'Paragraph';

/** Both modes use this view. React escapes the text, so markup in a token is shown and never interpreted. */
const Output = memo(({ text }: { text: string }) => text.split('\n\n').map((paragraph, index) => <Paragraph key={index} text={paragraph} />));
Output.displayName = 'Output';

export function StreamPanel({ session }: { session: Session }) {
  const [mode, setMode] = useState<Mode>('batched');
  const [draft, setDraft] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('Ready');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const active = useRef<AbortController>(null);

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    if (text) metrics.commits += 1;
  }, [text]);

  async function stream(url: string) {
    active.current?.abort();
    const abort = new AbortController();
    const { signal } = abort;
    active.current = abort;

    metrics.updates = 0;
    metrics.commits = 0;
    setText('');
    setError('');
    setStatus('Streaming…');
    setRunning(true);

    const append = (chunk: string) => {
      metrics.updates += 1;
      setText((current) => current + chunk);
    };
    const batcher = mode === 'batched' ? createTokenBatcher((chunk) => startTransition(() => append(chunk))) : null;
    signal.addEventListener('abort', () => batcher?.cancel());

    // In a transition, so the final status never appears before the final text.
    const settle = (finalStatus: string, message = '') => {
      batcher?.finish();
      startTransition(() => {
        setStatus(finalStatus);
        setError(message);
        setRunning(false);
      });
    };

    let count = 0;
    try {
      for await (const chunk of readTokens(url, session.token, signal)) {
        // Tokens of an old run can still be in its last network chunk.
        if (signal.aborted) return;
        count += 1;
        if (batcher) batcher.push(chunk);
        else append(chunk);
      }
      settle(`Complete: ${count} tokens`);
    } catch (caught) {
      if (!signal.aborted) settle(`Failed after ${count} tokens`, messageOf(caught));
    }
  }

  function start(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const tokens = Number(data.get('tokens'));
    const query = new URLSearchParams({ tokens: String(tokens), rate: String(Number(data.get('rate'))) });
    if (data.has('fail')) query.set('failAt', String(Math.floor(tokens / 2)));
    void stream(`${API}/stream?${query}`);
  }

  function stop() {
    if (!running) return;
    active.current?.abort();
    setRunning(false);
    setStatus('Stopped');
  }

  return (
    <section className="panel" aria-labelledby="stream-title">
      <h2 id="stream-title">Stream a response</h2>
      <p className="hint">The text is synthetic. The server generates it from a fixed seed, and no AI model is involved.</p>
      <form onSubmit={start}>
        <fieldset>
          <legend>Rendering</legend>
          <label className="choice">
            <input type="radio" name="mode" checked={mode === 'batched'} onChange={() => setMode('batched')} />
            Batched: at most one update per frame
          </label>
          <label className="choice">
            <input type="radio" name="mode" checked={mode === 'baseline'} onChange={() => setMode('baseline')} />
            Baseline: one update per token
          </label>
        </fieldset>
        <div className="fields">
          <div>
            <label htmlFor="tokens">Tokens (1 to 5000)</label>
            <input id="tokens" name="tokens" type="number" min={1} max={5000} defaultValue={400} required />
          </div>
          <div>
            <label htmlFor="rate">Tokens per second (20 to 2000)</label>
            <input id="rate" name="rate" type="number" min={20} max={2000} defaultValue={200} required />
          </div>
        </div>
        <label className="choice">
          <input type="checkbox" name="fail" />
          Fail halfway
        </label>
        <div className="actions">
          <button type="submit">{running ? 'Restart' : 'Start'}</button>
          <button type="button" className="secondary" aria-disabled={!running} onClick={stop}>
            Stop
          </button>
        </div>
      </form>
      <label htmlFor="draft">Draft your next message</label>
      <textarea id="draft" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} />
      {/* Only the state is announced. The output is not a live region, so tokens are not read one by one. */}
      <p role="status">{status}</p>
      <p className="error" role="alert">
        {error}
      </p>
      <h3 id="output-title">Response</h3>
      <div className="output" role="group" aria-labelledby="output-title">
        <Output text={text} />
      </div>
    </section>
  );
}
