import { useEffect, useRef, useState } from 'react';

import { useAuth } from '../auth/AuthProvider.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { useLiveActions, useLiveData, useLiveStatus } from '../state/LiveProvider.tsx';
import { getModelContext } from './modelContext.ts';
import { createTools } from './tools.ts';
import type { ConsentRequest } from './tools.ts';

/** Registers the page's tools with the browser and asks the user before a tool changes anything. */
export function WebMcpTools() {
  const auth = useAuth();
  const data = useLiveData();
  const { hasLoaded } = useLiveStatus();
  const { apply } = useLiveActions();
  const [question, setQuestion] = useState<ConsentRequest | null>(null);
  const decideRef = useRef<((isApproved: boolean) => void) | null>(null);
  // The tools are registered once and read the current page state when they run.
  const pageRef = useRef({ auth, data, hasLoaded });
  useEffect(() => {
    pageRef.current = { auth, data, hasLoaded };
  });

  useEffect(() => {
    const modelContext = getModelContext();
    if (!modelContext) return;
    const registration = new AbortController();

    const tools = createTools({
      getData: () => (pageRef.current.hasLoaded ? pageRef.current.data : null),
      getAuth: () => pageRef.current.auth,
      apply,
      requestConsent: (request, signal) => {
        if (decideRef.current) return null;
        return new Promise((resolve) => {
          const decide = (isApproved: boolean) => {
            if (decideRef.current !== decide) return;
            decideRef.current = null;
            setQuestion(null);
            resolve(isApproved);
          };
          decideRef.current = decide;
          if (signal?.aborted) return decide(false);
          signal?.addEventListener('abort', () => decide(false), { once: true });
          setQuestion(request);
        });
      },
    });
    for (const tool of tools) {
      // An async function also turns an exception of an older, synchronous API into a rejection.
      void (async () => modelContext.registerTool(tool, { signal: registration.signal }))().catch((error: unknown) => {
        if (!registration.signal.aborted) console.warn(`The browser did not register the tool ${tool.name}.`, error);
      });
    }
    return () => {
      registration.abort();
      decideRef.current?.(false);
    };
  }, [apply]);

  if (!question) return null;
  return (
    <Dialog title="Allow this action?" onClose={() => decideRef.current?.(false)}>
      <p>An AI agent in your browser asks to do this for you. Nothing is sent unless you approve.</p>
      <h3>{question.action}</h3>
      <dl className="consent">
        {question.details.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="actions">
        <button type="button" onClick={() => decideRef.current?.(false)}>
          Deny
        </button>
        <button type="button" className="primary" onClick={() => decideRef.current?.(true)}>
          Approve
        </button>
      </div>
    </Dialog>
  );
}
