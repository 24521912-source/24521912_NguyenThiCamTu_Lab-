import { useSwipeState } from './SwipeState.jsx'

import SwipeListeners, {
  PointerSwipeArea,
} from './SwipeListeners.jsx'

import ProfileCard from '../../components/ProfileCard.jsx'
import SwipeControls from '../../components/SwipeControls.jsx'
import ScoreDisplay from '../../components/ScoreDisplay.jsx'

export function SwipeDeckView({ profiles, state }) {
  const {
    history,
    score,
    currentProfile,
    remainingCount,
    canUndo,
    isExhausted,
    swipe,
    undoLastSwipe,
    isMutating,
    needsReload,
  } = state

  const interactionLocked = Boolean(
    isMutating || needsReload
  )

  return (
    <section
      className="swipe-deck"
      aria-label="Swipe deck"
      aria-busy={Boolean(isMutating)}
    >
      {!interactionLocked && (
        <SwipeListeners
          swipe={swipe}
          undoLastSwipe={undoLastSwipe}
        />
      )}

      <ScoreDisplay
        score={score}
        remainingCount={remainingCount}
        historyCount={history.length}
      />

      <div className="deck-area">
        {currentProfile ? (
          interactionLocked ? (
            <ProfileCard profile={currentProfile} />
          ) : (
            <PointerSwipeArea
              key={currentProfile.profileId}
              swipe={swipe}
            >
              <ProfileCard profile={currentProfile} />
            </PointerSwipeArea>
          )
        ) : (
          <div className="empty-deck" role="status">
            <h2>No more profiles</h2>
            <p>Undo your last swipe to restore a profile.</p>
          </div>
        )}
      </div>

      <SwipeControls
        onSwipe={swipe}
        onUndo={undoLastSwipe}
        canUndo={!interactionLocked && canUndo}
        disabled={interactionLocked || isExhausted}
      />

      {isMutating && (
        <p className="keyboard-hint" role="status">
          Saving your action...
        </p>
      )}

      <p className="keyboard-hint">
        Keyboard: ← Pass · ↑ Super Like · → Like · Backspace Undo
      </p>

      <p className="pointer-hint">
        Drag the card left, right or up to swipe.
      </p>

      <section className="history-panel">
        <h2>Swipe history</h2>

        {history.length === 0 ? (
          <p>No actions yet.</p>
        ) : (
          <ol className="history-list">
            {[...history].reverse().map((entry) => {
              const profile = profiles.find(
                (item) => item.profileId === entry.profileId
              )

              return (
                <li key={entry.actionId}>
                  <span>
                    {profile?.name ?? entry.profileId}
                  </span>

                  <strong
                    className={
                      entry.action === 'LIKE'
                        ? 'positive'
                        : 'negative'
                    }
                  >
                    {entry.action.replaceAll('_', ' ')}
                  </strong>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </section>
  )
}

export default function SwipeDeck({ profiles }) {
  const state = useSwipeState(profiles)

  return (
    <SwipeDeckView
      profiles={profiles}
      state={state}
    />
  )
}