import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.tsx';
import { createTrackerSource } from './data/realtimeRepository.ts';
import './styles.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element was not found.');
}

const source = createTrackerSource(import.meta.env, window.location.search);

createRoot(rootElement).render(
  <StrictMode>
    <App source={source} />
  </StrictMode>,
);
