import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { readRealtimeConfig } from './config/realtime';
import { createRealtimeSetup } from './services/realtime';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element was not found.');
}

const realtime = createRealtimeSetup(readRealtimeConfig(import.meta.env));

createRoot(rootElement).render(
  <StrictMode>
    <App realtime={realtime} />
  </StrictMode>,
);
