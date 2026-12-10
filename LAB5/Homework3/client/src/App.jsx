import { useEffect, useState } from 'react';

import AuthPanel from './auth/AuthPanel.jsx';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api'
).replace(/\/+$/, '');

export default function App() {
  const [status, setStatus] = useState('checking');
  const [service, setService] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/health`,
          {
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error('Health request failed.');
        }

        const data = await response.json();

        if (data.status !== 'ok') {
          throw new Error('Unexpected health response.');
        }

        if (!controller.signal.aborted) {
          setService(data.service);
          setStatus('connected');
        }
      } catch (error) {
        if (
          controller.signal.aborted ||
          error.name === 'AbortError'
        ) {
          return;
        }

        setService('');
        setStatus('disconnected');
      }
    }

    checkHealth();

    return () => {
      controller.abort();
    };
  }, []);

  const statusLabels = {
    checking: 'Checking API connection...',
    connected: 'Backend connected',
    disconnected: 'Backend unavailable',
  };

  return (
    <main className="app-shell">
      <section
        className="setup-card"
        aria-labelledby="setup-title"
      >
        <p className="eyebrow">
          UIT Web Application Development
        </p>

        <h1 id="setup-title">
          Multi-Room Real-Time Chat
        </h1>

        <p className="description">
          Lab 5 Homework 3
        </p>

        <div className="status-panel">
          <h2>System status</h2>

          <p
            className={`status status--${status}`}
            role="status"
          >
            {statusLabels[status]}
          </p>

          {service && (
            <p className="service-name">
              Service: {service}
            </p>
          )}
        </div>

        <AuthPanel />

        <p className="footer-note">
          Secure chat application foundation
        </p>
      </section>
    </main>
  );
}