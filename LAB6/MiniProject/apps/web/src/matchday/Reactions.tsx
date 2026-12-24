import { createReactionRequestSchema, MAX_REACTION_LENGTH, reactionSchema } from '@s3t/contracts';
import type { CreateReactionRequest, TeamResult } from '@s3t/contracts';
import { startTransition, useOptimistic, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { useAuth } from '../auth/AuthProvider.tsx';
import { isFinalRefusal } from '../evidence/composer.ts';
import { formatDateTime } from '../lib/format.ts';
import { errorMessage, requestAsUser } from '../lib/http.ts';
import { useLiveActions, useLiveData } from '../state/LiveProvider.tsx';
import { describeResult } from './Results.tsx';

const VISIBLE_REACTIONS = 30;

export const sendReaction = (body: CreateReactionRequest) => requestAsUser('POST', '/api/v2/reactions', reactionSchema, { body });

/** The live reaction feed and, for a signed-in user, the form that adds to it. */
export function Reactions({ results }: { results: readonly TeamResult[] }) {
  const auth = useAuth();
  const { reactions } = useLiveData();
  const { apply } = useLiveActions();
  const [text, setText] = useState('');
  const [chosenMatch, setChosenMatch] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  // Shown in the feed at once. React removes it when the request ends, also after a failure.
  const [pendingText, setPendingText] = useOptimistic<string | null>(null);
  /** An unchanged retry repeats the request ID, so one reaction is stored once. */
  const requestRef = useRef<CreateReactionRequest | null>(null);

  const labels = new Map(results.map((result) => [result.matchId, describeResult(result)]));
  const matchId = chosenMatch ?? results[0]?.matchId ?? '';
  const isBusy = pendingText !== null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    const field = event.currentTarget.querySelector('textarea');
    const previous = requestRef.current;
    const isRetry = previous?.matchId === matchId && previous.text === text.trim();
    const parsed = createReactionRequestSchema.safeParse({
      clientRequestId: isRetry ? previous.clientRequestId : crypto.randomUUID(),
      matchId,
      text,
    });
    setIsSent(false);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check your reaction.');
      field?.focus();
      return;
    }

    requestRef.current = parsed.data;
    startTransition(async () => {
      setPendingText(parsed.data.text);
      setProblem(null);
      try {
        const record = await sendReaction(parsed.data);
        requestRef.current = null;
        // In a transition, so the stored reaction replaces the pending one in the same render.
        startTransition(() => {
          apply([{ entity: 'reaction', committedAt: new Date().toISOString(), record }]);
          setText('');
          setChosenMatch(null);
          setIsSent(true);
        });
      } catch (error: unknown) {
        if (isFinalRefusal(error)) requestRef.current = null;
        startTransition(() => setProblem(`Not sent. ${errorMessage(error)}`));
      }
    });
  }

  return (
    <section className="panel" aria-labelledby="reactions-title">
      <h2 id="reactions-title">Fan reactions</h2>
      {auth.status !== 'signed-in' && <p className="hint">Sign in at the top of the page to add a reaction.</p>}
      {auth.status === 'signed-in' && results.length > 0 && (
        <form className="form" onSubmit={handleSubmit} aria-label="Add a reaction" aria-busy={isBusy} noValidate>
          <label htmlFor="reaction-match">Match</label>
          <select id="reaction-match" value={matchId} disabled={isBusy} onChange={(event) => setChosenMatch(event.target.value)}>
            {[...labels].map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <label htmlFor="reaction-text">Your reaction</label>
          <textarea
            id="reaction-text"
            rows={2}
            required
            maxLength={MAX_REACTION_LENGTH}
            readOnly={isBusy}
            value={text}
            aria-invalid={problem !== null}
            aria-describedby={problem ? 'reaction-problem' : undefined}
            onChange={(event) => {
              setText(event.target.value);
              // A result that arrives while the user writes must not change the selected match.
              setChosenMatch(matchId);
            }}
          />
          {problem && (
            <p id="reaction-problem" role="alert" className="error">
              {problem}
            </p>
          )}
          <button type="submit" className="primary" aria-disabled={isBusy}>
            {isBusy ? 'Sending…' : 'Send reaction'}
          </button>
          <p role="status" className="hint">
            {isSent && 'Your reaction is published.'}
          </p>
        </form>
      )}
      {reactions.length === 0 && !isBusy && <p>No fan reactions yet.</p>}
      <ul className="reactions" aria-label="Fan reactions">
        {isBusy && (
          <li className="muted">
            <blockquote>{pendingText}</blockquote>
            <p>Sending…</p>
          </li>
        )}
        {reactions.slice(0, VISIBLE_REACTIONS).map((reaction) => (
          <li key={reaction.id}>
            <blockquote>{reaction.text}</blockquote>
            <p className="hint">
              {reaction.authorName}, <time dateTime={reaction.createdAt}>{formatDateTime(reaction.createdAt)}</time>
              {reaction.isDemo && <span className="tag">Demo</span>}
              <br />
              {labels.get(reaction.matchId)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
