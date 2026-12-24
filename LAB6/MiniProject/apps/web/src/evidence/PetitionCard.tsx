import { signPetitionResponseSchema } from '@s3t/contracts';
import { startTransition, useId, useOptimistic, useState } from 'react';

import { useAuth } from '../auth/AuthProvider.tsx';
import { errorMessage, requestAsUser } from '../lib/http.ts';
import { useLiveActions, useLiveData } from '../state/LiveProvider.tsx';

export const signPetition = () => requestAsUser('POST', '/api/v2/petition/sign', signPetitionResponseSchema);

const numberFormat = new Intl.NumberFormat('en');

export function PetitionCard() {
  const id = useId();
  const auth = useAuth();
  const { petition } = useLiveData();
  const { apply } = useLiveActions();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  // The count that the user should see while the request runs. React drops it when the request ends, also
  // after a failure. It is a total and not "+1", because the stored count may already include the signature.
  const [expectedCount, setExpectedCount] = useOptimistic<number | null>(null);
  if (!petition) return null;

  const isSigning = expectedCount !== null;
  const count = Math.max(petition.count, expectedCount ?? 0);

  function sign(nextCount: number) {
    if (isSigning) return;
    startTransition(async () => {
      setExpectedCount(nextCount);
      setResult(null);
      try {
        const { petition: record, alreadySigned } = await signPetition();
        apply([{ entity: 'petition', committedAt: new Date().toISOString(), record }]);
        setResult({ ok: true, message: alreadySigned ? 'You have already signed. The count did not change.' : 'Your demo signature is counted.' });
      } catch (error: unknown) {
        setResult({ ok: false, message: `Not signed. ${errorMessage(error)}` });
      }
    });
  }

  return (
    <section className="panel petition" aria-labelledby={id}>
      <h2 id={id}>
        {petition.title}
        {petition.isDemo && <span className="tag">Demo</span>}
      </h2>
      <p>{petition.description}</p>
      <p>
        <strong className="big-number" data-testid="petition-count">
          {numberFormat.format(count)}
        </strong>{' '}
        of {numberFormat.format(petition.goal)} demo signatures
      </p>
      <progress max={petition.goal} value={Math.min(count, petition.goal)} aria-label="Demo signatures" />
      {auth.status === 'signed-in' ? (
        <button type="button" className="primary" aria-disabled={isSigning} onClick={() => sign(petition.count + 1)}>
          Add demo signature
        </button>
      ) : (
        <p className="hint">Sign in to add a demo signature. Each account counts once.</p>
      )}
      <p role="status" className="hint">
        {result?.ok && result.message}
      </p>
      {result && !result.ok && (
        <p role="alert" className="error">
          {result.message}
        </p>
      )}
    </section>
  );
}
