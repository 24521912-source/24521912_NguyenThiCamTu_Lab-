import { ErrorBoundary, reactErrorHandler } from '@sentry/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import { App } from './App.tsx';
import { CrashMessage } from './observability/CrashMessage.tsx';
import { initSentry } from './observability/sentry.ts';
import './styles.css';

initSentry(import.meta.env);

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

createRoot(root, {
  // The boundary reports what it catches. These cover the errors that never reach it.
  onUncaughtError: reactErrorHandler(),
  onRecoverableError: reactErrorHandler(),
}).render(
  <StrictMode>
    <ErrorBoundary fallback={<CrashMessage />}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
