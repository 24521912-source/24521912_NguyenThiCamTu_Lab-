import {
  SwipeDeckView,
} from './features/swipe/SwipeDeck.jsx'

import {
  useSwipeSession,
} from './hooks/useSwipeSession.js'

export default function App() {
  const session = useSwipeSession()

  return (
    <main className="app">
      <header className="app-header">
        <p className="eyebrow">Interactive Swipe Deck</p>

        <h1>Hen Ho Nhung Khong Yeu</h1>

        <p>Discover profiles and make your choices.</p>
      </header>

      {session.status === 'loading' && (
        <div className="empty-deck" role="status">
          <h2>Loading profiles...</h2>
          <p>Please wait while your history is loaded.</p>
        </div>
      )}

      {session.status === 'error' && (
        <div className="empty-deck">
          <h2>Unable to load the swipe deck</h2>

          <p role="alert">{session.error}</p>

          <div className="controls">
            <button
              type="button"
              className="undo-button"
              onClick={session.reload}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {session.status === 'ready' && (
        <>
          {session.mutationError && (
            <section className="history-panel">
              <h2>Unable to confirm your action</h2>

              <p role="alert">
                {session.mutationError}
              </p>

              <p>
                Reload your history before continuing.
              </p>

              <div className="controls">
                <button
                  type="button"
                  className="undo-button"
                  onClick={session.reload}
                >
                  Reload history
                </button>
              </div>
            </section>
          )}

          <SwipeDeckView
            profiles={session.profiles}
            state={session}
          />
        </>
      )}

      <footer className="app-footer">
        Like +10 · Pass -5 · Super Like -5
      </footer>
    </main>
  )
}