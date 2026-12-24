import { ErrorBoundary, reactErrorHandler } from '@sentry/react';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.tsx';
import { CrashMessage } from './components/CrashMessage.tsx';
import { createTrackerSource } from './data/realtimeRepository.ts';
import { initSentry } from './observability/sentry.ts';
import './styles.css';

initSentry(import.meta.env);

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element was not found.');
}

/** Creates the data source inside the error boundary, so a configuration mistake shows the fallback. */
function Root() {
  const [source] = useState(() => createTrackerSource(import.meta.env, window.location.search));
  return <App source={source} />;
}

createRoot(rootElement, {
  // The boundary reports what it catches. These cover the errors that never reach it.
  onUncaughtError: reactErrorHandler(),
  onRecoverableError: reactErrorHandler(),
}).render(
  <StrictMode>
    <ErrorBoundary fallback={<CrashMessage />}>
      <Root />
    </ErrorBoundary>
  </StrictMode>,
);
