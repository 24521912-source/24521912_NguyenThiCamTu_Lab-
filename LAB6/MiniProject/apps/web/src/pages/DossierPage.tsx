import { dossierDetailSchema } from '@s3t/contracts';
import type { Dossier } from '@s3t/contracts';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { Page } from '../components/Page.tsx';
import { PostFeed } from '../evidence/PostFeed.tsx';
import { ApiError, errorMessage, requestJson } from '../lib/http.ts';
import { useLiveActions } from '../state/LiveProvider.tsx';
import { NotFoundPage } from './NotFoundPage.tsx';

type Load = { status: 'loading' } | { status: 'ready'; dossier: Dossier } | { status: 'missing' } | { status: 'error'; message: string };

function useDossier(id: string) {
  const { apply } = useLiveActions();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoad({ status: 'loading' });
    requestJson(`/api/v2/dossiers/${encodeURIComponent(id)}`, dossierDetailSchema, { signal }).then(
      ({ dossier, posts }) => {
        if (signal.aborted) return;
        // Older posts of this dossier may be missing from the snapshot. The live state keeps them all.
        apply(posts.map((record) => ({ entity: 'post', committedAt: record.createdAt, record })));
        setLoad({ status: 'ready', dossier });
      },
      (error: unknown) => {
        if (signal.aborted) return;
        const isMissing = error instanceof ApiError && error.status === 404;
        setLoad(isMissing ? { status: 'missing' } : { status: 'error', message: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [id, attempt, apply]);

  return { load, retry: () => setAttempt((value) => value + 1) };
}

export function DossierPage() {
  const { id = '' } = useParams();
  const { load, retry } = useDossier(id);

  switch (load.status) {
    case 'missing':
      return <NotFoundPage what="dossier" />;
    case 'loading':
      return (
        <Page title="Dossier">
          <p role="status">Loading the dossier…</p>
        </Page>
      );
    case 'error':
      return (
        <Page title="Dossier">
          <p role="alert">The dossier could not be loaded. {load.message}</p>
          <button type="button" onClick={retry}>
            Load the dossier again
          </button>
        </Page>
      );
    case 'ready': {
      const { dossier } = load;
      return (
        <Page title={dossier.title} intro={dossier.summary}>
          {dossier.isDemo && <p className="notice">Demo dossier. Its incident, times and pictures are invented.</p>}
          <section aria-labelledby="timeline-title">
            <h2 id="timeline-title">What happened</h2>
            <ol className="timeline">
              {dossier.stories.map((story) => (
                <li key={story.id}>
                  <p className="muted">{story.happenedAt}</p>
                  <h3>{story.title}</h3>
                  <p>{story.text}</p>
                </li>
              ))}
            </ol>
          </section>
          <PostFeed title="Evidence in this dossier" emptyText="No evidence in this dossier yet." dossierId={dossier.id} />
          <p>
            <Link to="/">Back to all evidence</Link>
          </p>
        </Page>
      );
    }
  }
}
